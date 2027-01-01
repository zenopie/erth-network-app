import { fromBech32, toBech32 } from "@cosmjs/encoding";
import { getOr, seg, text as str } from "./rest";
import { ADDRESS_PREFIX } from "./config";

/**
 * x/allocation — both vote-directed emission streams (read-only).
 *
 *   CARETAKER   — one human, one vote.
 *   GROUNDWORKS — weighted by bonded stake (private derth + operator self-bond).
 */

export const STREAM_CARETAKER = 1;
export const STREAM_GROUNDWORKS = 2;

function streamPath(stream) {
  switch (stream) {
    case STREAM_CARETAKER:
      return "STREAM_ID_CARETAKER";
    case STREAM_GROUNDWORKS:
      return "STREAM_ID_GROUNDWORKS";
    default:
      throw new Error(`unknown allocation stream: ${stream}`);
  }
}

export const MAX_OPTION_PAGES = 1000;
export const DEFAULT_GROUNDWORKS_LEASE_SECONDS = 365 * 24 * 60 * 60;

/**
 * A stream's options plus its aggregates: { options, totalWeight, epoch, partial },
 * or null when the first read fails.
 */
export async function streamView(stream, { maxPages = MAX_OPTION_PAGES } = {}) {
  const options = [];
  let totalWeight = "0";
  let epoch = 0;
  let key = "";
  const seen = new Set();
  for (let page = 0; page < maxPages; page++) {
    const q = `?pagination.limit=100${key ? `&pagination.key=${encodeURIComponent(key)}` : ""}`;
    const data = await getOr(seg`/earth/allocation/v1/options/${streamPath(stream)}` + q, null);
    if (!data) return page === 0 ? null : { options, totalWeight, epoch, partial: true };
    options.push(...(data.options ?? []).map(toOption));
    if (page === 0) {
      totalWeight = /^\d+$/.test(String(data.total_weight ?? "")) ? String(data.total_weight) : "0";
      epoch = Number(data.epoch ?? 0);
    }
    key = data.pagination?.next_key ?? "";
    if (!key) return { options, totalWeight, epoch, partial: false };
    if (seen.has(key)) return { options, totalWeight, epoch, partial: true };
    seen.add(key);
  }
  return { options, totalWeight, epoch, partial: true };
}

/** Just the options of a stream ([] when unreadable). */
export async function allocationOptions(stream) {
  return (await streamView(stream))?.options ?? [];
}

/** How long a Groundworks split counts after it is cast or renewed (seconds). */
export async function groundworksLeaseSeconds() {
  const data = await getOr("/earth/allocation/v1/params", null);
  const n = Number(data?.params?.groundworks_lease_seconds ?? 0);
  return Number.isSafeInteger(n) && n > 0 ? n : DEFAULT_GROUNDWORKS_LEASE_SECONDS;
}

function toVoter(v) {
  return {
    splits: (v?.percentages ?? []).map((w) => ({
      optionId: Number(w.option_id),
      percent: Number(w.percent),
    })),
    optionWeights: (v?.option_weights ?? []).map((w) => ({
      optionId: Number(w.option_id),
      weight: w.weight ?? "0",
    })),
    weight: v?.weight ?? "0",
    epoch: Number(v?.epoch ?? 0),
    expiresAt: Number(v?.expires_at ?? 0),
  };
}

const VALIDATOR_VOTER_PREFIX = new TextEncoder().encode("gwpos/");

/** Voter key for a validator's aggregated Groundworks positions. */
export function validatorVoterAddress(valoper) {
  const { data } = fromBech32(valoper, 90);
  const key = new Uint8Array(VALIDATOR_VOTER_PREFIX.length + data.length);
  key.set(VALIDATOR_VOTER_PREFIX, 0);
  key.set(data, VALIDATOR_VOTER_PREFIX.length);
  return toBech32(ADDRESS_PREFIX, key, 90);
}

/** One validator's aggregated Groundworks positions as weighed by x/allocation. */
export async function validatorVoter(valoper) {
  const data = await getOr(
    seg`/earth/allocation/v1/voter/${streamPath(STREAM_GROUNDWORKS)}/${validatorVoterAddress(valoper)}`,
    null,
  );
  return { validator: valoper, ...toVoter(data?.voter) };
}

/** validatorVoter() for each operator, as a { valoper: voter } map. */
export async function validatorVoters(valopers) {
  const vs = await Promise.all(valopers.map((v) => validatorVoter(v).catch(() => null)));
  return Object.fromEntries(valopers.map((v, i) => [v, vs[i]]));
}

function toOption(o) {
  return {
    id: Number(o.id),
    stream: str(o.stream),
    title: str(o.title),
    description: str(o.description),
    kind: str(o.kind),
    recipient: str(o.recipient),
    handler: str(o.handler),
    claimer: str(o.claimer),
    removed: Boolean(o.removed),
    amountAllocated: o.amount_allocated ?? "0",
    accumulated: o.accumulated ?? "0",
  };
}
