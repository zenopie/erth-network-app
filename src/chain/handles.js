import { bech32m } from "@scure/base";
import { EARTH_API_URL, EARTH_CHAIN_ID, EARTH_LCD_URL } from "./config";
import { short } from "../utils/format";

/**
 * Handles (x/personhood): a registered human's name in the chain's public
 * directory for a shielded (erthz1…) address.
 *
 * Every lookup reads the WHOLE directory and filters it in the browser: there
 * is no per-handle query anywhere in this site.
 */

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 32;
export const LIVE = "live";
export const RENEWAL = "renewal";
export const FREE = "free";
const STATUSES = new Set([LIVE, RENEWAL, FREE]);

export const PAGE = 1000;
export const MAX_ROWS = 1_000_000;
const MAX_PAGES = MAX_ROWS / PAGE;
export const MAX_AHEAD_SECONDS = 10 * 365 * 86400;
const STREAM_RESTARTS = 3;

const SHIELDED_HRP = "erthz";
const SHIELDED_VERSION = 1;
const SHIELDED_BYTES = 65; // 1-byte version (0x01) || 32-byte owner_pk || 32-byte x25519_pk
const FR_MODULUS =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

/** Whether `h` is a handle as the chain spells one. */
export function validHandle(h) {
  if (typeof h !== "string" || h.length < HANDLE_MIN || h.length > HANDLE_MAX) return false;
  if (!/^[a-z0-9-]+$/.test(h)) return false;
  return h[0] !== "-" && h[h.length - 1] !== "-";
}

/** What someone typed ("@Alice", " alice ") as a handle, or null. */
export function parseHandle(input) {
  const h = String(input ?? "").trim().replace(/^@/, "").trim().toLowerCase();
  return validHandle(h) ? h : null;
}

/** "erthz1abcdefgh…wxyzwxyz" */
export const truncateAddress = (a, head = 14, tail = 8) => short(a, head, tail);

/** An entry's status as of `now` (unix seconds). */
export function statusAt(e, now) {
  if (e.status === FREE) return FREE;
  if (now < e.expiresAt) return e.status;
  if (now < e.renewalUntil) return RENEWAL;
  return FREE;
}

/** Lightweight bech32m structural check for an `erthz1…` shielded address. */
export function addressProblem(a) {
  const s = String(a ?? "").trim();
  if (!s) return "empty shielded address";
  if (s !== s.toLowerCase()) return "shielded address must be lowercase";
  try {
    const { prefix, words } = bech32m.decode(s, 128);
    if (prefix !== SHIELDED_HRP) return `unexpected prefix "${prefix}"`;
    const bytes = bech32m.fromWords(words);
    if (bytes.length !== SHIELDED_BYTES) return `expected ${SHIELDED_BYTES} bytes, got ${bytes.length}`;
    if (bytes[0] !== SHIELDED_VERSION) return `unknown shielded address version ${bytes[0]}`;
    if (bytes.slice(1, 33).every((b) => b === 0) || bytes.slice(33, 65).every((b) => b === 0)) {
      return "zero key in shielded address";
    }
    let ownerPk = 0n;
    for (let i = 1; i < 33; i++) ownerPk = (ownerPk << 8n) | BigInt(bytes[i]);
    if (ownerPk >= FR_MODULUS) return "non-canonical owner_pk in shielded address";
    return "";
  } catch (err) {
    return `not a valid shielded address (${err.message})`;
  }
}

const num = (v) => {
  const n = Number(v ?? 0);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("the handle directory holds a time that is not one");
  return n;
};

const entry = (handle, address, status, expiresAt, renewalUntil) => ({
  handle: String(handle ?? ""),
  address: String(address ?? ""),
  status: String(status ?? ""),
  expiresAt: num(expiresAt),
  renewalUntil: num(renewalUntil),
});

export const timesOk = (e, now) =>
  e.expiresAt > 0 && e.expiresAt <= e.renewalUntil && e.renewalUntil <= now + MAX_AHEAD_SECONDS;

function check(e, after, out, now) {
  if (!validHandle(e.handle)) throw new Error(`the directory holds ${JSON.stringify(e.handle.slice(0, 40))}, not a handle`);
  if (e.handle <= after || out.has(e.handle)) throw new Error(`the directory is out of order at ${e.handle}`);
  if (!STATUSES.has(e.status)) throw new Error(`handle ${e.handle}: status ${e.status.slice(0, 20)}`);
  if (!timesOk(e, now)) throw new Error(`handle ${e.handle}: times out of range`);
  if (out.size >= MAX_ROWS) throw new Error(`the directory has more than ${MAX_ROWS} handles`);
}

const unixNow = () => Math.floor(Date.now() / 1000);

export async function readChainDirectory(fetchChainPage, now = unixNow()) {
  const out = new Map();
  let start = "";
  for (let pages = 0; ; pages++) {
    if (pages > MAX_PAGES) throw new Error("the directory has too many pages");
    const page = await fetchChainPage(start, PAGE);
    if (page.handles.length > PAGE) throw new Error("the node sent more handles than a page holds");
    for (const e of page.handles) {
      check(e, start, out, now);
      out.set(e.handle, e);
      start = e.handle;
    }
    if (!page.next || page.handles.length === 0) return out;
    if (page.next !== start) throw new Error("the directory's next is not its last handle");
  }
}

export async function readStreamDirectory(fetchStreamPage, now = unixNow()) {
  for (let attempt = 0; attempt < STREAM_RESTARTS; attempt++) {
    const out = new Map();
    let from = 0;
    let height = null;
    let last = "";
    let moved = false;
    for (;;) {
      const page = await fetchStreamPage(from, PAGE);
      if (page.fromIndex !== from || page.handles.length > PAGE) throw new Error("the indexer's handle page is not the one asked for");
      if (from === 0) {
        height = page.height;
        if (!Number.isSafeInteger(page.size) || page.size < 0 || page.size > MAX_ROWS) {
          throw new Error(`the indexer's directory claims ${String(page.size).slice(0, 20)} handles`);
        }
      } else if (page.height !== height) {
        moved = true;
        break;
      }
      for (const e of page.handles) {
        check(e, last, out, now);
        out.set(e.handle, e);
        last = e.handle;
      }
      if (page.lastPage || page.handles.length < PAGE) {
        if (out.size !== page.size) throw new Error(`the indexer's directory holds ${out.size} of its ${page.size} handles`);
        return out;
      }
      from += PAGE;
      if (from / PAGE > MAX_PAGES) throw new Error("the directory has too many pages");
    }
    if (!moved) throw new Error("the indexer's handle stream ended early");
  }
  throw new Error("the indexer's handle directory kept changing while it was read");
}

const same = (a, b) =>
  a.handle === b.handle && a.address === b.address && a.status === b.status && a.expiresAt === b.expiresAt && a.renewalUntil === b.renewalUntil;

export function verifyAgainst(served, chain) {
  const out = new Map();
  for (const e of served.values()) {
    const c = chain.get(e.handle);
    const problem = !c ? "the chain has no such handle" : !same(e, c) ? "the chain names something else" : addressProblem(e.address);
    out.set(e.handle, { ...e, verified: !problem, problem });
  }
  for (const c of chain.values()) {
    if (out.has(c.handle)) continue;
    const problem = addressProblem(c.address);
    out.set(c.handle, { ...c, verified: !problem, problem });
  }
  return new Map([...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)));
}

export function createHandleDirectory({ fetchChainPage, fetchStreamPage = null, now = () => Math.floor(Date.now() / 1000), maxAgeSeconds = 600 }) {
  let entries = null;
  let fetchedAt = 0;
  let chainEntries = null;
  let chainFetchedAt = 0;

  async function chainDirectory(maxAge = maxAgeSeconds) {
    const t = now();
    if (chainEntries && t - chainFetchedAt >= 0 && t - chainFetchedAt <= maxAge) return chainEntries;
    chainEntries = await readChainDirectory(fetchChainPage, now());
    chainFetchedAt = now();
    return chainEntries;
  }

  async function all(maxAge = maxAgeSeconds) {
    const t = now();
    if (entries && t - fetchedAt >= 0 && t - fetchedAt <= maxAge) return entries;
    let out = null;
    if (fetchStreamPage) {
      try {
        out = await readStreamDirectory(fetchStreamPage, now());
      } catch {
        out = null;
      }
    }
    entries = out ?? (await chainDirectory(maxAge));
    fetchedAt = now();
    return entries;
  }

  function invalidate() {
    entries = null;
    chainEntries = null;
  }

  async function verifiedAll(maxAge = maxAgeSeconds) {
    const served = await all(maxAge);
    const chain = await chainDirectory(maxAge);
    return verifyAgainst(served, chain);
  }

  return {
    all,
    chainDirectory,
    invalidate,
    verifiedAll,
    lookup: async (h, maxAge) => (await all(maxAge)).get(h) ?? null,
    verifiedLookup: async (h, maxAge) => (await verifiedAll(maxAge)).get(h) ?? null,
  };
}

async function json(url) {
  const res = await fetch(url, { redirect: "error" });
  if (!res.ok) throw new Error(`${res.status} on ${url.replace(/\?.*$/, "")}`);
  return res.json();
}

export async function chainHandlesPage(start, limit) {
  const q = `start=${encodeURIComponent(start)}&limit=${limit}`;
  const d = await json(`${EARTH_LCD_URL}/earth/personhood/v1/handles?${q}`);
  return {
    handles: (d.handles ?? []).map((h) => entry(h.handle, h.address, h.status, h.expires_at, h.renewal_until)),
    next: String(d.next ?? ""),
  };
}

export function validBase(base, chainId, genesis, expected = EARTH_CHAIN_ID) {
  if (!chainId || !genesis || chainId !== expected) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(chainId) || !/^[0-9a-f]{16}$/.test(genesis)) return false;
  return base === `/privacy/${chainId}/${genesis}`;
}

let streamBase = null;

export async function streamHandlesPage(fromIndex, limit) {
  if (!streamBase) {
    const st = await json(`${EARTH_API_URL}/privacy/status`);
    if (!validBase(st.base, st.chain_id, st.genesis)) throw new Error("the privacy backend names no valid base");
    streamBase = st.base;
  }
  let d;
  try {
    d = await json(`${EARTH_API_URL}${streamBase}/handles?from_index=${fromIndex}&limit=${limit}`);
  } catch (e) {
    streamBase = null;
    throw e;
  }
  return {
    handles: (d.handles ?? []).map((r) => entry(r[0], r[1], r[2], r[3], r[4])),
    height: d.height ?? null,
    size: Number(d.size ?? 0),
    fromIndex: Number(d.from_index ?? -1),
    lastPage: Boolean(d.last_page),
  };
}

export const handleDirectory = createHandleDirectory({
  fetchChainPage: chainHandlesPage,
  fetchStreamPage: EARTH_API_URL ? streamHandlesPage : null,
});
