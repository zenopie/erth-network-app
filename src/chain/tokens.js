import { UANML, UERTH } from "./config";

/**
 * Static display metadata and exact integer formatting for chain denoms.
 */
export const TOKENS = {
  [UERTH]: { symbol: "ERTH", decimals: 6, logo: "/images/coin/ERTH.png" },
  [UANML]: { symbol: "ANML", decimals: 6, logo: "/images/coin/ANML.png" },
};

export const GENERIC_LOGO = "/images/coin/generic.svg";
export const logoOf = (denom) => tokenInfo(denom).logo ?? GENERIC_LOGO;

export function tokenInfo(denom) {
  if (TOKENS[denom]) return { denom, ...TOKENS[denom], known: true };
  if (typeof denom === "string" && /^dexlp\/\d+$/.test(denom)) {
    return { denom, symbol: `LP #${denom.slice("dexlp/".length)}`, decimals: 6, logo: null, known: true };
  }
  return { denom, symbol: String(denom ?? "?"), decimals: 0, logo: null, known: false };
}

export const symbolOf = (denom) => tokenInfo(denom).symbol;
export const decimalsOf = (denom) => tokenInfo(denom).decimals;
export const isKnownDenom = (denom) => tokenInfo(denom).known;

export function toMacro(amount, denom) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  return n / 10 ** decimalsOf(denom);
}

export function toMicro(amount, denom) {
  if (!isKnownDenom(denom)) return "0";
  const m = /^(\d*)(?:\.(\d*))?$/.exec(String(amount ?? "").trim());
  if (!m || (m[1] === "" && !m[2])) return "0";
  const d = decimalsOf(denom);
  if (/[1-9]/.test((m[2] ?? "").slice(d))) return "0";
  const frac = (m[2] ?? "").slice(0, d).padEnd(d, "0");
  return BigInt((m[1] || "0") + frac).toString();
}

export function formatUnits(amount, denom) {
  let v;
  try {
    v = BigInt(String(amount ?? "0"));
  } catch {
    return "0";
  }
  if (v < 0n) return "0";
  const d = decimalsOf(denom);
  const s = v.toString().padStart(d + 1, "0");
  const frac = s.slice(s.length - d).replace(/0+$/, "");
  return s.slice(0, s.length - d) + (frac ? "." + frac : "");
}

export function toBigInt(v) {
  if (typeof v === "bigint") return v < 0n ? 0n : v;
  if (typeof v === "number" && !Number.isSafeInteger(v)) return 0n;
  const s = String(v ?? "").trim();
  if (!/^\d+$/.test(s)) return 0n;
  return BigInt(s);
}

export function sumBig(values) {
  let t = 0n;
  for (const v of values) t += toBigInt(v);
  return t;
}

export function byBigDesc(a, b) {
  const x = toBigInt(a), y = toBigInt(b);
  return x > y ? -1 : x < y ? 1 : 0;
}

export function percentString(part, total, digits = 1) {
  const p = toBigInt(part), t = toBigInt(total);
  if (t === 0n) return null;
  const scale = 10n ** BigInt(digits);
  const q = (p * 100n * scale * 2n + t) / (2n * t);
  if (!digits) return q.toString();
  const s = q.toString().padStart(digits + 1, "0");
  return `${s.slice(0, -digits)}.${s.slice(-digits)}`;
}

export function ratio(part, total) {
  const t = toBigInt(total);
  if (t === 0n) return 0;
  const SCALE = 10n ** 15n;
  return Number((toBigInt(part) * SCALE) / t) / 1e15;
}

let decimalSeparator;
function decimalSep() {
  if (decimalSeparator === undefined) {
    try {
      decimalSeparator = new Intl.NumberFormat().formatToParts(1.1).find((x) => x.type === "decimal")?.value ?? ".";
    } catch {
      decimalSeparator = ".";
    }
  }
  return decimalSeparator;
}

export function formatMacro(amount, denom, maxFraction = 3) {
  const [i, f = ""] = formatUnits(toBigInt(amount).toString(), denom).split(".");
  const frac = f.slice(0, maxFraction).replace(/0+$/, "");
  const int = BigInt(i).toLocaleString();
  return frac ? `${int}${decimalSep()}${frac}` : int;
}
