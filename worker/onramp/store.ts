import type { OnrampOrderRecord } from './types';

export type GasSponsorKind = 'earth' | 'injective';

export interface SponsorSlotRequest {
  kind: GasSponsorKind;
  address: string;
  orderId: string;
  leaseId: string;
  utcDay: string;
  dailyCap: number;
  oncePerAddress: boolean;
  /** Optional minimum seconds between sponsorships for the same address. */
  cooldownSeconds?: number;
}

export interface SponsorSlotCommit {
  kind: GasSponsorKind;
  address: string;
  orderId: string;
  leaseId: string;
  utcDay: string;
}

export interface OnrampStore {
  getOrder(orderId: string): Promise<OnrampOrderRecord | null>;
  putOrder(order: OnrampOrderRecord): Promise<void>;
  /** Lists most recent order IDs associated with this exact (earthAddress, baseAddress) wallet pair. */
  listWalletOrderIds(earthAddress: string, baseAddress: string): Promise<string[]>;
  /**
   * Atomically checks once-per-address history, per-address cooldown, daily cap
   * (including active in-flight leases), recipient lease, and sponsor broadcast lock.
   * Backed by a strongly-consistent SQLite Durable Object when bound, with KV +
   * isolate lock fallback otherwise.
   */
  tryReserveSponsorSlot(req: SponsorSlotRequest): Promise<boolean>;
  commitSponsorSlot(commit: SponsorSlotCommit): Promise<void>;
  releaseSponsorSlot(
    kind: GasSponsorKind,
    address: string,
    orderId: string,
    leaseId: string,
  ): Promise<void>;
}

const ORDER_KEY_PREFIX = 'onramp:order:';
const WALLET_INDEX_PREFIX = 'onramp:wallet_orders:';
const MAX_WALLET_INDEX_ORDERS = 5;
const SPONSOR_ADDR_PREFIX = 'onramp:sponsored:';
const SPONSOR_LEASE_PREFIX = 'onramp:lease:';
const DAILY_BUDGET_PREFIX = 'onramp:daily_sponsors:';
const ORDER_TTL_SECONDS = 60 * 60 * 24 * 30;
const SPONSOR_ADDR_TTL_SECONDS = 60 * 60 * 24 * 365;
const SPONSOR_LEASE_TTL_SECONDS = 60;
const DAILY_BUDGET_TTL_SECONDS = 60 * 60 * 48;
const SPONSOR_GUARD_DO_NAME = 'global-sponsor-guard-v1';

const memoryOrders = new Map<string, OnrampOrderRecord>();
const memoryWalletIndices = new Map<string, string[]>();
const memorySponsoredAt = new Map<string, number>();
const memoryLeases = new Map<string, string>();
const memoryBroadcastLocks = new Map<GasSponsorKind, string>();
/** Per-isolate synchronous lock maps closing in-isolate TOCTOU races when DO is unbound. */
const isolateSponsorLocks = new Map<string, string>();
const isolateBroadcastLocks = new Map<GasSponsorKind, string>();
const memoryDailyCounts = new Map<string, number>();
let warnedUnboundKv = false;

function walletIndexKey(earthAddress: string, baseAddress: string): string {
  return `${WALLET_INDEX_PREFIX}${earthAddress.trim().toLowerCase()}:${baseAddress.trim().toLowerCase()}`;
}

function prependBoundedOrderId(existing: string[], orderId: string): string[] {
  const deduped = [orderId, ...existing.filter((id) => id !== orderId)];
  return deduped.slice(0, MAX_WALLET_INDEX_ORDERS);
}

function sponsorAddrKey(kind: GasSponsorKind, address: string): string {
  return `${SPONSOR_ADDR_PREFIX}${kind}:${address.trim().toLowerCase()}`;
}

function sponsorLeaseKey(kind: GasSponsorKind, address: string): string {
  return `${SPONSOR_LEASE_PREFIX}${kind}:${address.trim().toLowerCase()}`;
}

function dailyBudgetKey(kind: GasSponsorKind, utcDay: string): string {
  return `${DAILY_BUDGET_PREFIX}${kind}:${utcDay}`;
}

async function callSponsorGuard(
  ns: DurableObjectNamespace,
  path: '/reserve' | '/commit' | '/release',
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const stub = ns.get(ns.idFromName(SPONSOR_GUARD_DO_NAME));
  const res = await stub.fetch(`https://sponsor-guard.internal${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Sponsor guard DO ${path} failed with HTTP ${res.status}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

export function createMemoryOnrampStore(): OnrampStore {
  const orders = new Map<string, OnrampOrderRecord>();
  const walletIndices = new Map<string, string[]>();
  const sponsoredAt = new Map<string, number>();
  const leases = new Map<string, string>();
  const broadcastLocks = new Map<GasSponsorKind, string>();
  const dailyCounts = new Map<string, number>();

  return {
    async getOrder(orderId) {
      const existing = orders.get(orderId);
      return existing ? structuredClone(existing) : null;
    },
    async putOrder(order) {
      orders.set(order.orderId, structuredClone(order));
      const idxKey = walletIndexKey(order.earthAddress, order.baseAddress);
      const prev = walletIndices.get(idxKey) ?? [];
      walletIndices.set(idxKey, prependBoundedOrderId(prev, order.orderId));
    },
    async listWalletOrderIds(earthAddress, baseAddress) {
      return [...(walletIndices.get(walletIndexKey(earthAddress, baseAddress)) ?? [])];
    },
    async tryReserveSponsorSlot(req) {
      if (req.dailyCap <= 0) return false;
      const aKey = sponsorAddrKey(req.kind, req.address);
      const prevAt = sponsoredAt.get(aKey);
      if (prevAt !== undefined) {
        if (req.oncePerAddress) return false;
        if (req.cooldownSeconds && Date.now() - prevAt < req.cooldownSeconds * 1000) return false;
      }
      const count = dailyCounts.get(dailyBudgetKey(req.kind, req.utcDay)) ?? 0;
      if (count >= req.dailyCap) return false;
      const key = sponsorLeaseKey(req.kind, req.address);
      if (leases.has(key) || broadcastLocks.has(req.kind)) return false;
      leases.set(key, req.leaseId);
      broadcastLocks.set(req.kind, req.leaseId);
      return true;
    },
    async commitSponsorSlot(commit) {
      const dKey = dailyBudgetKey(commit.kind, commit.utcDay);
      dailyCounts.set(dKey, (dailyCounts.get(dKey) ?? 0) + 1);
      sponsoredAt.set(sponsorAddrKey(commit.kind, commit.address), Date.now());
      const key = sponsorLeaseKey(commit.kind, commit.address);
      if (leases.get(key) === commit.leaseId) leases.delete(key);
      if (broadcastLocks.get(commit.kind) === commit.leaseId) broadcastLocks.delete(commit.kind);
    },
    async releaseSponsorSlot(kind, address, _orderId, leaseId) {
      const key = sponsorLeaseKey(kind, address);
      if (leases.get(key) === leaseId) leases.delete(key);
      if (broadcastLocks.get(kind) === leaseId) broadcastLocks.delete(kind);
    },
  };
}

export function createOnrampStore(
  kv?: KVNamespace,
  sponsorGuard?: DurableObjectNamespace,
): OnrampStore {
  const sponsorOps: Pick<
    OnrampStore,
    'tryReserveSponsorSlot' | 'commitSponsorSlot' | 'releaseSponsorSlot'
  > = sponsorGuard
    ? {
        async tryReserveSponsorSlot(req) {
          const data = await callSponsorGuard(sponsorGuard, '/reserve', {
            kind: req.kind,
            address: req.address,
            orderId: req.orderId,
            leaseId: req.leaseId,
            utcDay: req.utcDay,
            dailyCap: req.dailyCap,
            oncePerAddress: req.oncePerAddress,
            cooldownSeconds: req.cooldownSeconds ?? 0,
          });
          return Boolean(data.acquired);
        },
        async commitSponsorSlot(commit) {
          await callSponsorGuard(sponsorGuard, '/commit', {
            kind: commit.kind,
            address: commit.address,
            orderId: commit.orderId,
            leaseId: commit.leaseId,
            utcDay: commit.utcDay,
          });
        },
        async releaseSponsorSlot(kind, address, orderId, leaseId) {
          await callSponsorGuard(sponsorGuard, '/release', { kind, address, orderId, leaseId });
        },
      }
    : kv
      ? {
          async tryReserveSponsorSlot(req) {
            if (req.dailyCap <= 0) return false;
            const leaseKey = sponsorLeaseKey(req.kind, req.address);
            if (isolateSponsorLocks.has(leaseKey) || isolateBroadcastLocks.has(req.kind)) {
              return false;
            }
            isolateSponsorLocks.set(leaseKey, req.leaseId);
            isolateBroadcastLocks.set(req.kind, req.leaseId);
            try {
              const [alreadyRaw, rawCount, remoteLease] = await Promise.all([
                kv.get(sponsorAddrKey(req.kind, req.address), 'json') as Promise<{
                  sponsoredAt?: string;
                } | null>,
                kv.get(dailyBudgetKey(req.kind, req.utcDay)),
                kv.get(leaseKey),
              ]);
              const count = rawCount ? Number.parseInt(rawCount, 10) : 0;
              const prevTs = alreadyRaw?.sponsoredAt ? Date.parse(alreadyRaw.sponsoredAt) : NaN;
              const blockedByHistory =
                alreadyRaw !== null &&
                (req.oncePerAddress ||
                  (Boolean(req.cooldownSeconds) &&
                    Number.isFinite(prevTs) &&
                    Date.now() - prevTs < (req.cooldownSeconds ?? 0) * 1000));
              if (
                blockedByHistory ||
                (Number.isFinite(count) && count >= req.dailyCap) ||
                remoteLease !== null
              ) {
                if (isolateSponsorLocks.get(leaseKey) === req.leaseId) isolateSponsorLocks.delete(leaseKey);
                if (isolateBroadcastLocks.get(req.kind) === req.leaseId) isolateBroadcastLocks.delete(req.kind);
                return false;
              }
              await kv.put(leaseKey, req.leaseId, { expirationTtl: SPONSOR_LEASE_TTL_SECONDS });
              return true;
            } catch (err) {
              if (isolateSponsorLocks.get(leaseKey) === req.leaseId) isolateSponsorLocks.delete(leaseKey);
              if (isolateBroadcastLocks.get(req.kind) === req.leaseId) isolateBroadcastLocks.delete(req.kind);
              throw err;
            }
          },
          async commitSponsorSlot(commit) {
            const dKey = dailyBudgetKey(commit.kind, commit.utcDay);
            const leaseKey = sponsorLeaseKey(commit.kind, commit.address);
            try {
              const [raw, remoteLease] = await Promise.all([kv.get(dKey), kv.get(leaseKey)]);
              const prev = raw ? Number.parseInt(raw, 10) : 0;
              const next = (Number.isFinite(prev) && prev > 0 ? prev : 0) + 1;
              const ops: Promise<unknown>[] = [
                kv.put(dKey, String(next), { expirationTtl: DAILY_BUDGET_TTL_SECONDS }),
                kv.put(
                  sponsorAddrKey(commit.kind, commit.address),
                  JSON.stringify({ orderId: commit.orderId, sponsoredAt: new Date().toISOString() }),
                  { expirationTtl: SPONSOR_ADDR_TTL_SECONDS },
                ),
              ];
              if (remoteLease === commit.leaseId) {
                ops.push(kv.delete(leaseKey));
              }
              await Promise.all(ops);
            } finally {
              if (isolateSponsorLocks.get(leaseKey) === commit.leaseId) isolateSponsorLocks.delete(leaseKey);
              if (isolateBroadcastLocks.get(commit.kind) === commit.leaseId) isolateBroadcastLocks.delete(commit.kind);
            }
          },
          async releaseSponsorSlot(kind, address, _orderId, leaseId) {
            const leaseKey = sponsorLeaseKey(kind, address);
            try {
              const remoteLease = await kv.get(leaseKey);
              if (remoteLease === leaseId) {
                await kv.delete(leaseKey);
              }
            } finally {
              if (isolateSponsorLocks.get(leaseKey) === leaseId) isolateSponsorLocks.delete(leaseKey);
              if (isolateBroadcastLocks.get(kind) === leaseId) isolateBroadcastLocks.delete(kind);
            }
          },
        }
      : {
          async tryReserveSponsorSlot(req) {
            if (req.dailyCap <= 0) return false;
            const aKey = sponsorAddrKey(req.kind, req.address);
            const prevAt = memorySponsoredAt.get(aKey);
            if (prevAt !== undefined) {
              if (req.oncePerAddress) return false;
              if (req.cooldownSeconds && Date.now() - prevAt < req.cooldownSeconds * 1000) {
                return false;
              }
            }
            const count = memoryDailyCounts.get(dailyBudgetKey(req.kind, req.utcDay)) ?? 0;
            if (count >= req.dailyCap) return false;
            const key = sponsorLeaseKey(req.kind, req.address);
            if (memoryLeases.has(key) || memoryBroadcastLocks.has(req.kind)) return false;
            memoryLeases.set(key, req.leaseId);
            memoryBroadcastLocks.set(req.kind, req.leaseId);
            return true;
          },
          async commitSponsorSlot(commit) {
            const dKey = dailyBudgetKey(commit.kind, commit.utcDay);
            memoryDailyCounts.set(dKey, (memoryDailyCounts.get(dKey) ?? 0) + 1);
            memorySponsoredAt.set(sponsorAddrKey(commit.kind, commit.address), Date.now());
            const key = sponsorLeaseKey(commit.kind, commit.address);
            if (memoryLeases.get(key) === commit.leaseId) memoryLeases.delete(key);
            if (memoryBroadcastLocks.get(commit.kind) === commit.leaseId) memoryBroadcastLocks.delete(commit.kind);
          },
          async releaseSponsorSlot(kind, address, _orderId, leaseId) {
            const key = sponsorLeaseKey(kind, address);
            if (memoryLeases.get(key) === leaseId) memoryLeases.delete(key);
            if (memoryBroadcastLocks.get(kind) === leaseId) memoryBroadcastLocks.delete(kind);
          },
        };

  if (!kv) {
    if (!warnedUnboundKv) {
      warnedUnboundKv = true;
      console.warn(
        '[onramp] ONRAMP_ORDERS KV namespace is not bound; using in-memory store (non-persistent across Worker isolates).',
      );
    }
    return {
      async getOrder(orderId) {
        const existing = memoryOrders.get(orderId);
        return existing ? structuredClone(existing) : null;
      },
      async putOrder(order) {
        memoryOrders.set(order.orderId, structuredClone(order));
        const idxKey = walletIndexKey(order.earthAddress, order.baseAddress);
        const prev = memoryWalletIndices.get(idxKey) ?? [];
        memoryWalletIndices.set(idxKey, prependBoundedOrderId(prev, order.orderId));
      },
      async listWalletOrderIds(earthAddress, baseAddress) {
        return [...(memoryWalletIndices.get(walletIndexKey(earthAddress, baseAddress)) ?? [])];
      },
      ...sponsorOps,
    };
  }

  return {
    async getOrder(orderId) {
      const raw = await kv.get(`${ORDER_KEY_PREFIX}${orderId}`, 'json');
      return (raw as OnrampOrderRecord | null) ?? null;
    },
    async putOrder(order) {
      await kv.put(`${ORDER_KEY_PREFIX}${order.orderId}`, JSON.stringify(order), {
        expirationTtl: ORDER_TTL_SECONDS,
      });
      const idxKey = walletIndexKey(order.earthAddress, order.baseAddress);
      const rawIdx = (await kv.get(idxKey, 'json')) as unknown;
      const existing = Array.isArray(rawIdx)
        ? rawIdx.filter((v): v is string => typeof v === 'string')
        : [];
      const next = prependBoundedOrderId(existing, order.orderId);
      if (next[0] !== existing[0] || next.length !== existing.length) {
        await kv.put(idxKey, JSON.stringify(next), { expirationTtl: ORDER_TTL_SECONDS });
      }
    },
    async listWalletOrderIds(earthAddress, baseAddress) {
      const rawIdx = (await kv.get(walletIndexKey(earthAddress, baseAddress), 'json')) as unknown;
      return Array.isArray(rawIdx) ? rawIdx.filter((v): v is string => typeof v === 'string') : [];
    },
    ...sponsorOps,
  };
}
