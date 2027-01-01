import { DurableObject } from 'cloudflare:workers';
import type { GasSponsorKind } from './store';

const LEASE_TTL_MS = 60_000;
const RESERVATION_RETENTION_MS = 24 * 60 * 60 * 1000;
const DAILY_RETENTION_DAYS = 3;
const COMMIT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function cutoffUtcDay(nowMs: number, daysBack: number): string {
  return new Date(nowMs - daysBack * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Strongly-consistent SQLite Cloudflare Durable Object coordinating:
 * - global daily sponsor caps (counting committed + active in-flight leases),
 * - once-per-address history and per-address cooldown windows,
 * - per-recipient active leases, and
 * - per-sponsor-key broadcast serialization (preventing Earth sequence / EVM nonce collisions).
 *
 * All state checks and mutations execute synchronously via `this.ctx.storage.sql`
 * with zero async interleaving.
 */
export class OnrampSponsorGuardDO extends DurableObject {
  private schemaReady = false;

  private ensureSchema(): void {
    if (this.schemaReady) return;
    const sql = this.ctx.storage.sql;
    sql.exec(`
      CREATE TABLE IF NOT EXISTS sponsor_leases (
        kind TEXT NOT NULL,
        address TEXT NOT NULL,
        order_id TEXT NOT NULL,
        lease_id TEXT NOT NULL,
        utc_day TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        PRIMARY KEY (kind, address)
      );
      CREATE TABLE IF NOT EXISTS sponsor_broadcast_locks (
        kind TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        lease_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sponsored_addrs (
        kind TEXT NOT NULL,
        address TEXT NOT NULL,
        order_id TEXT NOT NULL,
        last_sponsored_at INTEGER NOT NULL,
        PRIMARY KEY (kind, address)
      );
      CREATE TABLE IF NOT EXISTS daily_counts (
        kind TEXT NOT NULL,
        utc_day TEXT NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY (kind, utc_day)
      );
      CREATE TABLE IF NOT EXISTS sponsor_attempt_reservations (
        lease_id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        address TEXT NOT NULL,
        utc_day TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sponsor_commits (
        order_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        committed_at INTEGER NOT NULL,
        PRIMARY KEY (order_id, kind)
      );
      DROP TABLE IF EXISTS sponsor_reservations;
    `);
    const leaseCols = sql.exec<{ name: string }>('PRAGMA table_info(sponsor_leases)').toArray();
    if (!leaseCols.some((c) => c.name === 'lease_id')) {
      sql.exec("ALTER TABLE sponsor_leases ADD COLUMN lease_id TEXT NOT NULL DEFAULT ''");
    }
    const lockCols = sql.exec<{ name: string }>('PRAGMA table_info(sponsor_broadcast_locks)').toArray();
    if (!lockCols.some((c) => c.name === 'lease_id')) {
      sql.exec("ALTER TABLE sponsor_broadcast_locks ADD COLUMN lease_id TEXT NOT NULL DEFAULT ''");
    }
    this.schemaReady = true;
  }

  private pruneExpired(nowMs: number): void {
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM sponsor_leases WHERE expires_at <= ?', nowMs);
    sql.exec('DELETE FROM sponsor_broadcast_locks WHERE expires_at <= ?', nowMs);
    sql.exec(
      'DELETE FROM sponsor_attempt_reservations WHERE created_at < ?',
      nowMs - RESERVATION_RETENTION_MS,
    );
    sql.exec('DELETE FROM daily_counts WHERE utc_day < ?', cutoffUtcDay(nowMs, DAILY_RETENTION_DAYS));
    sql.exec('DELETE FROM sponsor_commits WHERE committed_at < ?', nowMs - COMMIT_RETENTION_MS);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }
    const url = new URL(request.url);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return Response.json({ error: 'invalid_json' }, { status: 400 });
    }

    const kind = body.kind as GasSponsorKind | undefined;
    const address = typeof body.address === 'string' ? body.address.trim().toLowerCase() : '';
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const leaseId = typeof body.leaseId === 'string' ? body.leaseId.trim() : '';
    const utcDay = typeof body.utcDay === 'string' ? body.utcDay.trim() : '';
    if ((kind !== 'earth' && kind !== 'injective') || !address || !orderId || !leaseId) {
      return Response.json({ error: 'invalid_params' }, { status: 400 });
    }

    this.ensureSchema();
    const sql = this.ctx.storage.sql;
    const now = Date.now();
    this.pruneExpired(now);

    if (url.pathname === '/reserve') {
      const dailyCap = typeof body.dailyCap === 'number' ? Math.trunc(body.dailyCap) : 0;
      const oncePerAddress = Boolean(body.oncePerAddress);
      const cooldownSeconds =
        typeof body.cooldownSeconds === 'number' && body.cooldownSeconds > 0
          ? Math.trunc(body.cooldownSeconds)
          : 0;

      if (dailyCap <= 0 || !utcDay) {
        return Response.json({ acquired: false, reason: 'daily_cap' });
      }

      const prevSponsored = sql
        .exec<{ last_sponsored_at: number }>(
          'SELECT last_sponsored_at FROM sponsored_addrs WHERE kind = ? AND address = ?',
          kind,
          address,
        )
        .toArray()[0];

      if (prevSponsored) {
        if (oncePerAddress) {
          return Response.json({ acquired: false, reason: 'already_sponsored' });
        }
        if (cooldownSeconds > 0 && now - prevSponsored.last_sponsored_at < cooldownSeconds * 1000) {
          return Response.json({ acquired: false, reason: 'cooldown' });
        }
      }

      const committed =
        sql
          .exec<{ count: number }>(
            'SELECT count FROM daily_counts WHERE kind = ? AND utc_day = ?',
            kind,
            utcDay,
          )
          .toArray()[0]?.count ?? 0;

      const activeLeases =
        sql
          .exec<{ cnt: number }>(
            'SELECT COUNT(*) AS cnt FROM sponsor_leases WHERE kind = ? AND utc_day = ?',
            kind,
            utcDay,
          )
          .toArray()[0]?.cnt ?? 0;

      if (committed + activeLeases >= dailyCap) {
        return Response.json({ acquired: false, reason: 'daily_cap' });
      }

      const existingLease = sql
        .exec<{ order_id: string }>(
          'SELECT order_id FROM sponsor_leases WHERE kind = ? AND address = ?',
          kind,
          address,
        )
        .toArray()[0];
      if (existingLease) {
        return Response.json({ acquired: false, reason: 'leased' });
      }

      const broadcastBusy = sql
        .exec<{ order_id: string }>(
          'SELECT order_id FROM sponsor_broadcast_locks WHERE kind = ?',
          kind,
        )
        .toArray()[0];
      if (broadcastBusy) {
        return Response.json({ acquired: false, reason: 'sponsor_busy' });
      }

      const expiresAt = now + LEASE_TTL_MS;
      sql.exec(
        'INSERT INTO sponsor_leases (kind, address, order_id, lease_id, utc_day, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        kind,
        address,
        orderId,
        leaseId,
        utcDay,
        expiresAt,
      );
      sql.exec(
        'INSERT INTO sponsor_broadcast_locks (kind, order_id, lease_id, expires_at) VALUES (?, ?, ?, ?)',
        kind,
        orderId,
        leaseId,
        expiresAt,
      );
      sql.exec(
        `INSERT OR REPLACE INTO sponsor_attempt_reservations (lease_id, order_id, kind, address, utc_day, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        leaseId,
        orderId,
        kind,
        address,
        utcDay,
        now,
      );
      return Response.json({ acquired: true });
    }

    if (url.pathname === '/commit') {
      if (!utcDay) {
        return Response.json({ error: 'invalid_params' }, { status: 400 });
      }
      const alreadyCommitted = sql
        .exec<{ order_id: string }>(
          'SELECT order_id FROM sponsor_commits WHERE order_id = ? AND kind = ?',
          orderId,
          kind,
        )
        .toArray()[0];
      if (alreadyCommitted) {
        sql.exec(
          'DELETE FROM sponsor_leases WHERE kind = ? AND address = ? AND lease_id = ?',
          kind,
          address,
          leaseId,
        );
        sql.exec('DELETE FROM sponsor_broadcast_locks WHERE kind = ? AND lease_id = ?', kind, leaseId);
        sql.exec('DELETE FROM sponsor_attempt_reservations WHERE lease_id = ?', leaseId);
        return Response.json({ ok: true, duplicate: true });
      }

      // Validate against durable per-attempt reservation records (not the short-lived lease) so
      // slow-but-successful broadcasts (> 60s) still record daily-cap spend & cooldown cleanly
      // while never deleting a newer attempt's lock or reservation for the same order.
      const reservation = sql
        .exec<{ order_id: string; kind: string; address: string; utc_day: string }>(
          'SELECT order_id, kind, address, utc_day FROM sponsor_attempt_reservations WHERE lease_id = ?',
          leaseId,
        )
        .toArray()[0];
      if (
        !reservation ||
        reservation.order_id !== orderId ||
        reservation.kind !== kind ||
        reservation.address !== address
      ) {
        return Response.json({ error: 'lease_mismatch' }, { status: 409 });
      }
      const commitUtcDay = reservation.utc_day || utcDay;

      sql.exec(
        'INSERT INTO sponsor_commits (order_id, kind, committed_at) VALUES (?, ?, ?)',
        orderId,
        kind,
        now,
      );
      sql.exec(
        `INSERT INTO daily_counts (kind, utc_day, count) VALUES (?, ?, 1)
         ON CONFLICT(kind, utc_day) DO UPDATE SET count = count + 1`,
        kind,
        commitUtcDay,
      );
      sql.exec(
        `INSERT INTO sponsored_addrs (kind, address, order_id, last_sponsored_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(kind, address) DO UPDATE SET order_id = excluded.order_id, last_sponsored_at = excluded.last_sponsored_at`,
        kind,
        address,
        orderId,
        now,
      );
      sql.exec(
        'DELETE FROM sponsor_leases WHERE kind = ? AND address = ? AND lease_id = ?',
        kind,
        address,
        leaseId,
      );
      sql.exec(
        'DELETE FROM sponsor_broadcast_locks WHERE kind = ? AND lease_id = ?',
        kind,
        leaseId,
      );
      sql.exec('DELETE FROM sponsor_attempt_reservations WHERE lease_id = ?', leaseId);
      return Response.json({ ok: true });
    }

    if (url.pathname === '/release') {
      sql.exec(
        'DELETE FROM sponsor_leases WHERE kind = ? AND address = ? AND lease_id = ?',
        kind,
        address,
        leaseId,
      );
      sql.exec(
        'DELETE FROM sponsor_broadcast_locks WHERE kind = ? AND lease_id = ?',
        kind,
        leaseId,
      );
      sql.exec('DELETE FROM sponsor_attempt_reservations WHERE lease_id = ?', leaseId);
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'not_found' }, { status: 404 });
  }
}
