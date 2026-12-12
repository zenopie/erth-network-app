import { getOr, seg } from "./rest";
import { UERTH, lpDenom } from "./config";

/**
 * x/dex — spoke-and-wheel AMM hubbed on ERTH (read-only).
 */

/** All pools: { id, lpDenom, erthReserve, tokenDenom, tokenReserve, volumeErth, lastTradedDay }. */
export async function pools() {
  const data = await getOr("/earth/dex/v1/pool", { pool: [] });
  return (data.pool ?? []).map(toPool);
}

/** A single pool by id, or null. */
export async function pool(poolId) {
  const data = await getOr(seg`/earth/dex/v1/pool/${poolId}`, null);
  return data?.pool ? toPool(data.pool) : null;
}

/** The pool pairing ERTH with `tokenDenom`, or null if there is none. */
export async function poolForToken(tokenDenom) {
  return (await pools()).find((p) => p.tokenDenom === tokenDenom) ?? null;
}

function toPool(p) {
  return {
    id: Number(p.pool_id),
    lpDenom: lpDenom(p.pool_id),
    erthReserve: p.reserve_erth.amount,
    tokenDenom: p.reserve_token.denom,
    tokenReserve: p.reserve_token.amount,
    volumeErth: p.volume_erth ?? "0",
    lastTradedDay: Number(p.last_traded_day ?? 0),
  };
}

/** Live flat reflexive swap fee details from v1.7.0+, or null if unavailable. */
export async function swapFee() {
  const data = await getOr("/earth/dex/v1/swap_fee", null);
  if (!data?.swap_fee) return null;
  return {
    swapFee: data.swap_fee,
    minSwapFee: data.min_swap_fee ?? null,
    maxSwapFee: data.max_swap_fee ?? null,
    dailyFeeVolume: data.daily_fee_volume ?? "0",
  };
}

/** The live swap fee exactly as the chain holds it (a decimal string), or null. */
export async function swapFeeDec() {
  const live = await getOr("/earth/dex/v1/swap_fee", null);
  if (live?.swap_fee != null && live.swap_fee !== "") return live.swap_fee;
  const data = await getOr("/earth/dex/v1/params", null);
  return data?.params?.swap_fee ?? null;
}

/** Swap fee as a percent number (e.g. 0.3 for 0.3%). */
export async function swapFeePercent() {
  const dec = await swapFeeDec();
  return dec !== null ? Number(dec) : 0;
}

/** How long withdrawn LP shares are escrowed before they pay out, in seconds. */
export async function lpUnbondingSeconds() {
  const data = await getOr("/earth/dex/v1/params", null);
  return Number(data?.params?.lp_unbonding_seconds ?? 0);
}

export const AUCTION_PENDING = "AUCTION_STATUS_PENDING";
export const AUCTION_OPEN = "AUCTION_STATUS_OPEN";
export const AUCTION_SETTLED = "AUCTION_STATUS_SETTLED";

/** The one-shot genesis liquidity auction, or null when the chain has none. */
export async function liquidityAuction() {
  const data = await getOr("/earth/dex/v1/liquidity_auction", null);
  const a = data?.auction;
  if (!a) return null;
  return {
    status: a.status ?? "AUCTION_STATUS_UNSPECIFIED",
    bidDenom: a.bid_denom ?? "",
    endTime: Number(a.end_time ?? 0),
    erthForBidders: a.erth_for_bidders?.amount ?? "0",
    erthForPool: a.erth_for_pool?.amount ?? "0",
    totalRaised: a.total_raised ?? "0",
    poolId: Number(a.pool_id ?? 0),
    claimed: a.claimed ?? "0",
  };
}

/** Every live protocol-owned-liquidity retirement schedule, keyed by pool id. */
export async function polBurns() {
  const data = await getOr("/earth/dex/v1/pol_burns", null);
  const byPool = {};
  for (const s of data?.schedules ?? []) {
    const id = Number(s.pool_id ?? 0);
    if (!id) continue;
    byPool[id] = {
      poolId: id,
      totalShares: s.total_shares ?? "0",
      sharesRemaining: s.shares_remaining ?? "0",
      startTime: Number(s.start_time ?? 0),
      durationSeconds: Number(s.duration_seconds ?? 0),
    };
  }
  return byPool;
}

// --- exact integer AMM quoting (read-only simulator) ---

const DEC_SCALE = 10n ** 18n;
const HUNDRED = 100n;

export function parseDec18(s) {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(String(s ?? "").trim());
  if (!m) return null;
  const frac = (m[2] ?? "").slice(0, 18).padEnd(18, "0");
  return BigInt(m[1]) * DEC_SCALE + BigInt(frac);
}

/**
 * Mirrors x/dex/keeper/amm.go `feeOf`:
 *   LegacyNewDecFromInt(amount).Mul(swapFee).Quo(100).Ceil().TruncateInt()
 * `Quo` rounds at the 18th decimal place half-even before `Ceil`.
 */
export function exactFee(amount, swapFee) {
  const amt = BigInt(amount);
  const dec = typeof swapFee === "bigint" ? swapFee : parseDec18(swapFee);
  if (amt <= 0n || dec === null || dec <= 0n) return 0n;
  const prod = amt * dec;
  const q = prod / HUNDRED;
  const r = prod % HUNDRED;
  const twice = r * 2n;
  const atto = twice > HUNDRED || (twice === HUNDRED && (q & 1n) === 1n) ? q + 1n : q;
  const whole = atto / DEC_SCALE;
  const frac = atto % DEC_SCALE;
  return frac > 0n ? whole + 1n : whole;
}

/**
 * Mirrors x/dex/keeper/amm.go `splitFee`: odd unit goes to the burn so
 * burn + pool == fee exactly and rounding never favours a recipient over burn.
 */
export function splitFee(fee) {
  const f = BigInt(fee);
  if (f <= 0n) return { burn: 0n, pool: 0n };
  const burn = (f + 1n) / 2n;
  return { burn, pool: f - burn };
}

export function exactHubToToken(reserveErth, reserveToken, erthIn, swapFee) {
  const re = BigInt(reserveErth);
  const rt = BigInt(reserveToken);
  const amt = BigInt(erthIn);
  if (re <= 0n || rt <= 0n || amt <= 0n) return { out: 0n, fee: 0n, burn: 0n };
  const fee = exactFee(amt, swapFee);
  const { burn } = splitFee(fee);
  const effective = amt - fee;
  if (effective <= 0n) return { out: 0n, fee, burn };
  const out = (effective * rt) / (re + effective);
  return { out, fee, burn };
}

export function exactTokenToHub(reserveErth, reserveToken, tokenIn, swapFee) {
  const re = BigInt(reserveErth);
  const rt = BigInt(reserveToken);
  const amt = BigInt(tokenIn);
  if (re <= 0n || rt <= 0n || amt <= 0n) return { out: 0n, fee: 0n, burn: 0n };
  const gross = (amt * re) / (rt + amt);
  const fee = exactFee(gross, swapFee);
  const { burn } = splitFee(fee);
  return { out: gross - fee, fee, burn };
}

export async function simulateSwapExactIn(amountIn, denomIn, denomOut) {
  const q =
    `offer_denom=${encodeURIComponent(denomIn)}` +
    `&offer_amount=${encodeURIComponent(String(amountIn))}` +
    `&ask_denom=${encodeURIComponent(denomOut)}`;
  const data = await getOr(`/earth/dex/v1/simulate_swap_exact_in?${q}`, null);
  const outputAmount = data?.token_out?.amount ?? data?.amount_out;
  if (!outputAmount) return null;
  return {
    outputAmount,
    feeErth: data.fee?.amount ?? data.fee_erth ?? "0",
    burnedErth: data.erth_burned ?? data.burned_erth ?? "0",
  };
}

export async function quoteSwap(amountIn, denomIn, denomOut) {
  const amt = BigInt(amountIn);
  if (amt <= 0n || denomIn === denomOut) {
    return { outputAmount: "0", feeErth: "0", burnedErth: "0" };
  }
  const sim = await simulateSwapExactIn(amt.toString(), denomIn, denomOut);
  if (sim) return sim;

  const [all, feeStr] = await Promise.all([pools(), swapFeeDec()]);
  if (feeStr === null) return null;
  const byToken = new Map(all.map((p) => [p.tokenDenom, p]));

  if (denomIn === UERTH) {
    const p = byToken.get(denomOut);
    if (!p) return null;
    const { out, fee, burn } = exactHubToToken(p.erthReserve, p.tokenReserve, amt, feeStr);
    return { outputAmount: out.toString(), feeErth: fee.toString(), burnedErth: burn.toString() };
  }
  if (denomOut === UERTH) {
    const p = byToken.get(denomIn);
    if (!p) return null;
    const { out, fee, burn } = exactTokenToHub(p.erthReserve, p.tokenReserve, amt, feeStr);
    return { outputAmount: out.toString(), feeErth: fee.toString(), burnedErth: burn.toString() };
  }
  const pIn = byToken.get(denomIn);
  const pOut = byToken.get(denomOut);
  if (!pIn || !pOut) return null;
  const h1 = exactTokenToHub(pIn.erthReserve, pIn.tokenReserve, amt, feeStr);
  const h2 = exactHubToToken(pOut.erthReserve, pOut.tokenReserve, h1.out, feeStr);
  const fee = h1.fee + h2.fee;
  return {
    outputAmount: h2.out.toString(),
    feeErth: fee.toString(),
    burnedErth: (h1.burn + h2.burn).toString(),
  };
}
