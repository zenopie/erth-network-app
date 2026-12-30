import type { OnrampOrderRecord } from './types';

export type GasSponsorKind = 'base' | 'earth' | 'injective';

export interface OnrampStore {
  getOrder(orderId: string): Promise<OnrampOrderRecord | null>;
  putOrder(order: OnrampOrderRecord): Promise<void>;
  /** Lists most recent order IDs associated with this exact (earthAddress, baseAddress) wallet pair. */
  listWalletOrderIds(earthAddress: string, baseAddress: string): Promise<string[]>;
  hasSponsoredAddress(kind: GasSponsorKind, address: string): Promise<boolean>;
  markSponsoredAddress(kind: GasSponsorKind, address: string, orderId: string): Promise<void>;
  hasConsumedSettlement(settlementKey: string): Promise<boolean>;
  markConsumedSettlement(settlementKey: string, orderId: string): Promise<void>;
  /** Atomically acquires a short-lived lease on settlementKey (`intentHash`); returns false if already leased. */
  tryAcquireSettlementLease(settlementKey: string, orderId: string): Promise<boolean>;
  releaseSettlementLease(settlementKey: string): Promise<void>;
  /** Atomically acquires a short-lived lease on (kind, address); returns false if already leased. */
  tryAcquireSponsorLease(kind: GasSponsorKind, address: string, orderId: string): Promise<boolean>;
  releaseSponsorLease(kind: GasSponsorKind, address: string): Promise<void>;
  getDailySponsorCount(kind: GasSponsorKind, utcDay: string): Promise<number>;
  incrementDailySponsorCount(kind: GasSponsorKind, utcDay: string): Promise<number>;
}

const ORDER_KEY_PREFIX = 'onramp:order:';
const WALLET_INDEX_PREFIX = 'onramp:wallet_orders:';
const MAX_WALLET_INDEX_ORDERS = 5;
const SPONSOR_ADDR_PREFIX = 'onramp:sponsored:';
const SPONSOR_LEASE_PREFIX = 'onramp:lease:';
const CONSUMED_SETTLEMENT_PREFIX = 'onramp:settlement:';
const SETTLEMENT_LEASE_PREFIX = 'onramp:settlement_lease:';
const DAILY_BUDGET_PREFIX = 'onramp:daily_sponsors:';
const ORDER_TTL_SECONDS = 60 * 60 * 24 * 30;
const SPONSOR_ADDR_TTL_SECONDS = 60 * 60 * 24 * 365;
const CONSUMED_SETTLEMENT_TTL_SECONDS = 60 * 60 * 24 * 90;
const SPONSOR_LEASE_TTL_SECONDS = 60;
const DAILY_BUDGET_TTL_SECONDS = 60 * 60 * 48;

const memoryOrders = new Map<string, OnrampOrderRecord>();
const memoryWalletIndices = new Map<string, string[]>();
const memorySponsored = new Set<string>();
const memoryLeases = new Set<string>();
const memorySettlements = new Set<string>();
const memorySettlementLeases = new Set<string>();
/** Per-isolate synchronous lock sets closing in-isolate TOCTOU races even when backed by KV. */
const isolateSponsorLocks = new Set<string>();
const isolateSettlementLocks = new Set<string>();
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

function consumedSettlementKey(settlementKey: string): string {
  return `${CONSUMED_SETTLEMENT_PREFIX}${settlementKey.trim().toLowerCase()}`;
}

function settlementLeaseKey(settlementKey: string): string {
  return `${SETTLEMENT_LEASE_PREFIX}${settlementKey.trim().toLowerCase()}`;
}

function dailyBudgetKey(kind: GasSponsorKind, utcDay: string): string {
  return `${DAILY_BUDGET_PREFIX}${kind}:${utcDay}`;
}

export function createMemoryOnrampStore(): OnrampStore {
  const orders = new Map<string, OnrampOrderRecord>();
  const walletIndices = new Map<string, string[]>();
  const sponsored = new Set<string>();
  const leases = new Set<string>();
  const settlements = new Set<string>();
  const settlementLeases = new Set<string>();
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
    async hasSponsoredAddress(kind, address) {
      return sponsored.has(sponsorAddrKey(kind, address));
    },
    async markSponsoredAddress(kind, address) {
      sponsored.add(sponsorAddrKey(kind, address));
    },
    async hasConsumedSettlement(settlementKey) {
      return settlements.has(consumedSettlementKey(settlementKey));
    },
    async markConsumedSettlement(settlementKey) {
      settlements.add(consumedSettlementKey(settlementKey));
    },
    async tryAcquireSettlementLease(settlementKey) {
      const key = settlementLeaseKey(settlementKey);
      if (settlementLeases.has(key)) return false;
      settlementLeases.add(key);
      return true;
    },
    async releaseSettlementLease(settlementKey) {
      settlementLeases.delete(settlementLeaseKey(settlementKey));
    },
    async tryAcquireSponsorLease(kind, address) {
      const key = sponsorLeaseKey(kind, address);
      if (leases.has(key)) return false;
      leases.add(key);
      return true;
    },
    async releaseSponsorLease(kind, address) {
      leases.delete(sponsorLeaseKey(kind, address));
    },
    async getDailySponsorCount(kind, utcDay) {
      return dailyCounts.get(dailyBudgetKey(kind, utcDay)) ?? 0;
    },
    async incrementDailySponsorCount(kind, utcDay) {
      const key = dailyBudgetKey(kind, utcDay);
      const next = (dailyCounts.get(key) ?? 0) + 1;
      dailyCounts.set(key, next);
      return next;
    },
  };
}

export function createOnrampStore(kv?: KVNamespace): OnrampStore {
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
      async hasSponsoredAddress(kind, address) {
        return memorySponsored.has(sponsorAddrKey(kind, address));
      },
      async markSponsoredAddress(kind, address) {
        memorySponsored.add(sponsorAddrKey(kind, address));
      },
      async hasConsumedSettlement(settlementKey) {
        return memorySettlements.has(consumedSettlementKey(settlementKey));
      },
      async markConsumedSettlement(settlementKey) {
        memorySettlements.add(consumedSettlementKey(settlementKey));
      },
      async tryAcquireSettlementLease(settlementKey) {
        const key = settlementLeaseKey(settlementKey);
        if (memorySettlementLeases.has(key)) return false;
        memorySettlementLeases.add(key);
        return true;
      },
      async releaseSettlementLease(settlementKey) {
        memorySettlementLeases.delete(settlementLeaseKey(settlementKey));
      },
      async tryAcquireSponsorLease(kind, address) {
        const key = sponsorLeaseKey(kind, address);
        if (memoryLeases.has(key)) return false;
        memoryLeases.add(key);
        return true;
      },
      async releaseSponsorLease(kind, address) {
        memoryLeases.delete(sponsorLeaseKey(kind, address));
      },
      async getDailySponsorCount(kind, utcDay) {
        return memoryDailyCounts.get(dailyBudgetKey(kind, utcDay)) ?? 0;
      },
      async incrementDailySponsorCount(kind, utcDay) {
        const key = dailyBudgetKey(kind, utcDay);
        const next = (memoryDailyCounts.get(key) ?? 0) + 1;
        memoryDailyCounts.set(key, next);
        return next;
      },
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
    async hasSponsoredAddress(kind, address) {
      const marker = await kv.get(sponsorAddrKey(kind, address));
      return marker !== null;
    },
    async markSponsoredAddress(kind, address, orderId) {
      await kv.put(
        sponsorAddrKey(kind, address),
        JSON.stringify({ orderId, sponsoredAt: new Date().toISOString() }),
        { expirationTtl: SPONSOR_ADDR_TTL_SECONDS },
      );
    },
    async hasConsumedSettlement(settlementKey) {
      const marker = await kv.get(consumedSettlementKey(settlementKey));
      return marker !== null;
    },
    async markConsumedSettlement(settlementKey, orderId) {
      await kv.put(
        consumedSettlementKey(settlementKey),
        JSON.stringify({ orderId, consumedAt: new Date().toISOString() }),
        { expirationTtl: CONSUMED_SETTLEMENT_TTL_SECONDS },
      );
    },
    async tryAcquireSettlementLease(settlementKey, orderId) {
      const key = settlementLeaseKey(settlementKey);
      if (isolateSettlementLocks.has(key)) {
        return false;
      }
      isolateSettlementLocks.add(key);
      try {
        const remote = await kv.get(key);
        if (remote !== null) {
          isolateSettlementLocks.delete(key);
          return false;
        }
        await kv.put(key, orderId, { expirationTtl: SPONSOR_LEASE_TTL_SECONDS });
        return true;
      } catch (err) {
        isolateSettlementLocks.delete(key);
        throw err;
      }
    },
    async releaseSettlementLease(settlementKey) {
      const key = settlementLeaseKey(settlementKey);
      isolateSettlementLocks.delete(key);
      await kv.delete(key);
    },
    async tryAcquireSponsorLease(kind, address, orderId) {
      const key = sponsorLeaseKey(kind, address);
      if (isolateSponsorLocks.has(key)) {
        return false;
      }
      isolateSponsorLocks.add(key);
      try {
        const remote = await kv.get(key);
        if (remote !== null) {
          isolateSponsorLocks.delete(key);
          return false;
        }
        await kv.put(key, orderId, { expirationTtl: SPONSOR_LEASE_TTL_SECONDS });
        return true;
      } catch (err) {
        isolateSponsorLocks.delete(key);
        throw err;
      }
    },
    async releaseSponsorLease(kind, address) {
      const key = sponsorLeaseKey(kind, address);
      isolateSponsorLocks.delete(key);
      await kv.delete(key);
    },
    async getDailySponsorCount(kind, utcDay) {
      const raw = await kv.get(dailyBudgetKey(kind, utcDay));
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    },
    async incrementDailySponsorCount(kind, utcDay) {
      const key = dailyBudgetKey(kind, utcDay);
      const raw = await kv.get(key);
      const prev = raw ? Number.parseInt(raw, 10) : 0;
      const next = (Number.isFinite(prev) && prev > 0 ? prev : 0) + 1;
      await kv.put(key, String(next), { expirationTtl: DAILY_BUDGET_TTL_SECONDS });
      return next;
    },
  };
}
