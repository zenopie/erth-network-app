import { canonicalAddress } from "../address";
import { ADDRESS_PREFIX } from "../config";

// Route parameters (the URL bar) reach CometBFT query strings. Each is checked
// against its exact shape first so malformed URLs cannot rewrite a search.
const MAX_INT64 = (1n << 63n) - 1n;

/** A block height from a route: a decimal int64 >= 1, else null. */
export function routeHeight(v) {
  const s = String(v ?? "");
  if (!/^[1-9]\d{0,18}$/.test(s) || BigInt(s) > MAX_INT64) return null;
  return s;
}

/** A canonical transparent bech32 address from a route; null if invalid. */
export function routeAddress(v) {
  return canonicalAddress(v) ?? canonicalAddress(v, `${ADDRESS_PREFIX}valoper`);
}

/** A tx hash from a route (64 hex), upper-cased; null if it is not one. */
export function routeTxHash(v) {
  const s = String(v ?? "").trim();
  return /^[0-9a-fA-F]{64}$/.test(s) ? s.toUpperCase() : null;
}

/**
 * Classifies a search term so the UI knows where to route it.
 * Heights are digits, tx hashes are 64 hex chars, everything else bech32.
 */
export function classifySearch(term) {
  const t = term.trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return { kind: "block", value: t };
  if (/^[0-9a-fA-F]{64}$/.test(t)) return { kind: "tx", value: t.toUpperCase() };
  const account = routeAddress(t);
  if (account) return { kind: "account", value: account };
  return null;
}
