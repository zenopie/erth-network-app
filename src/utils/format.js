import { toMacro } from "../chain/tokens";

/**
 * Format an annual rate given as a decimal ratio (e.g. 0.25 -> "25.0%").
 *
 * A rate can be real and still round to nothing: a deep pool earning fees on
 * thin volume yields a genuinely tiny number, so tiny positive rates render as
 * "<0.01%" rather than rounding away to zero.
 */
export function formatApr(ratio) {
  if (ratio == null || !Number.isFinite(ratio) || ratio < 0) return "—";
  const pct = ratio * 100;
  if (pct === 0) return "0%";
  if (pct < 0.01) return "<0.01%";
  if (pct < 1) return `${pct.toFixed(2)}%`;
  if (pct < 100) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct).toLocaleString()}%`;
}

/**
 * A span of seconds in the largest unit that still reads as a round number —
 * "7 days" rather than "604800 seconds".
 */
export function formatDuration(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return "0s";
  const units = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [name, size] of units) {
    if (s >= size) {
      const n = Math.round(s / size);
      return `${n} ${name}${n === 1 ? "" : "s"}`;
    }
  }
  return `${Math.round(s)} seconds`;
}

/** A base amount in whole units, at most two decimals ("1,234.5"). */
export const formatAmount = (micro, denom) =>
  toMacro(micro ?? 0, denom).toLocaleString(undefined, { maximumFractionDigits: 2 });

/** Compact macro reserve formatting ("1.2M", "45.3K", "8,420"). */
export function formatCompactReserve(raw, decimals = 6) {
  const n = Number(raw ?? 0) / Math.pow(10, decimals);
  if (!Number.isFinite(n)) return "—";
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${(n / 1e3).toFixed(1)}K`;
  return Math.round(n).toLocaleString();
}

/** Truncate an address, hash, or long identifier ("earth1abcd…wxyz"). */
export function short(s, head = 10, tail = 6) {
  const str = String(s ?? "");
  if (!str) return "";
  if (str.length <= head + tail + 1) return str;
  return `${str.slice(0, head)}…${str.slice(-tail)}`;
}
