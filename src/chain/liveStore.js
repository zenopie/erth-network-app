import { useEffect, useState } from "react";
import * as allocation from "./allocation";
import { aprFor } from "./apr";
import * as bank from "./bank";
import { UANML, UERTH } from "./config";
import * as dex from "./dex";
import * as explorer from "./explorer";
import * as gov from "./gov";
import * as personhood from "./personhood";
import * as shielded from "./shielded";
import * as staking from "./staking";

/**
 * Unified, progressive in-memory live store for the web companion app.
 *
 * - Strictly zero cookies / zero localStorage (matches Privacy Policy)
 * - Streams every independent chain read into shared SPA state as soon as it lands
 * - Computes live Staking APR & Pool APR identically to Earth Wallet mobile
 * - Refreshes quietly every 30s while the tab is visible
 */

const EMISSION_PER_YEAR_UERTH = 1_000_000 * 86_400 * 365; // 1 ERTH/sec per pillar

const initial = () => ({
  height: null,
  humans: null,
  caretakerVoters: null,
  notes: null,
  bonded: null,
  unbondingDays: null,
  erthSupply: null,
  anmlSupply: null,
  pools: [],
  poolsLoaded: false,
  swapFeePercent: 0.3,
  lpUnbondingSeconds: 0,
  caretaker: null,
  groundworks: null,
  proposals: [],
  proposalsLoaded: false,
  validators: [],
  validatorsLoaded: false,
  syncing: true,
  updatedAt: 0,
});

let state = initial();
const listeners = new Set();
let inflight = null;
let timer = null;

function emit() {
  for (const fn of listeners) fn(state);
}

function patch(partial) {
  state = { ...state, ...partial, updatedAt: Date.now() };
  emit();
}

export function refreshLiveNetwork() {
  if (inflight) return inflight;
  state = { ...state, syncing: true };
  emit();

  // Tier 1: hero & primary companion figures (6 focused reads, avoids LCD burst rate limits)
  const tier1 = [
    explorer.latestBlock().then((b) => {
      if (b?.height) patch({ height: b.height });
    }).catch(() => {}),

    staking.totalBonded().then((bonded) => {
      if (bonded != null) patch({ bonded });
    }).catch(() => {}),

    dex.pools().then((pools) => {
      if (Array.isArray(pools) && (pools.length > 0 || state.pools.length === 0)) {
        patch({ pools, poolsLoaded: true });
      }
    }).catch(() => {}),

    allocation.streamView(allocation.STREAM_GROUNDWORKS).then((g) => {
      if (g) patch({ groundworks: g });
    }).catch(() => {}),

    allocation.streamView(allocation.STREAM_CARETAKER).then((c) => {
      if (c) patch({ caretaker: c });
    }).catch(() => {}),

    personhood.registrationCount().then((humans) => {
      if (humans != null) patch({ humans });
    }).catch(() => {}),
  ];

  // Tier 2: secondary detail reads staggered gently so public LCD never rate-limits
  const tier2 = new Promise((resolve) => setTimeout(resolve, 280)).then(() =>
    Promise.allSettled([
      dex.swapFeePercent().then((fee) => {
        if (fee != null && fee > 0) patch({ swapFeePercent: fee });
      }).catch(() => {}),

      dex.lpUnbondingSeconds().then((unb) => {
        if (unb != null && unb > 0) patch({ lpUnbondingSeconds: unb });
      }).catch(() => {}),

      staking.unbondingDays().then((days) => {
        if (days != null) patch({ unbondingDays: days });
      }).catch(() => {}),

      gov.proposals(25).then((p) => {
        if (p) patch({ proposals: p, proposalsLoaded: true });
      }).catch(() => {}),

      explorer.validators().then((v) => {
        if (Array.isArray(v?.validators)) {
          patch({ validators: v.validators, validatorsLoaded: true });
        }
      }).catch(() => {}),

      personhood.caretakerVoterCount().then((v) => {
        if (v != null) patch({ caretakerVoters: v });
      }).catch(() => {}),

      shielded.tree().then((t) => {
        if (t?.size != null) patch({ notes: t.size });
      }).catch(() => {}),

      bank.supplyOrNull(UERTH).then((s) => {
        if (s != null) patch({ erthSupply: s });
      }).catch(() => {}),

      bank.supplyOrNull(UANML).then((s) => {
        if (s != null) patch({ anmlSupply: s });
      }).catch(() => {}),
    ]),
  );

  inflight = Promise.allSettled([...tier1, tier2]).finally(() => {
    inflight = null;
    state = { ...state, syncing: false };
    emit();
  });
  return inflight;
}

function ensurePolling() {
  if (timer || typeof window === "undefined") return;
  refreshLiveNetwork();
  timer = window.setInterval(() => {
    if (document.visibilityState === "visible") refreshLiveNetwork();
  }, 30_000);
}

/** Derived live metrics computed identically to mobile Earth Wallet. */
export function deriveMetrics(s) {
  // Base Staking APR (before validator commission): 1 ERTH/s pillar / total bonded
  const bondedNum = Number(s.bonded ?? 0);
  const stakingApr = bondedNum > 0 ? EMISSION_PER_YEAR_UERTH / bondedNum : null;

  // LP rewards share of Groundworks stream
  let lpOptionShare = 0;
  if (s.groundworks?.options?.length) {
    const total = Number(s.groundworks.totalWeight ?? 0);
    if (total > 0) {
      const lp = s.groundworks.options
        .filter((o) => !o.removed && o.handler === "lp_rewards")
        .reduce((acc, o) => acc + Number(o.amountAllocated ?? 0), 0);
      lpOptionShare = lp / total;
    }
  }

  const poolAprs = {};
  let bestPoolApr = null;
  for (const p of s.pools ?? []) {
    const res = aprFor(p, s.pools, lpOptionShare, s.swapFeePercent);
    poolAprs[p.id] = res;
    if (res && (bestPoolApr == null || res.total > bestPoolApr)) {
      bestPoolApr = res.total;
    }
  }

  return { stakingApr, lpOptionShare, poolAprs, bestPoolApr };
}

export function formatApr(ratio) {
  if (ratio == null || !Number.isFinite(ratio)) return "—";
  const pct = ratio * 100;
  if (pct === 0) return "0%";
  if (pct < 0.01) return "<0.01%";
  if (pct < 1) return `${pct.toFixed(2)}%`;
  if (pct < 100) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct).toLocaleString()}%`;
}

export function formatCompactReserve(raw, decimals = 6) {
  const n = Number(raw ?? 0) / Math.pow(10, decimals);
  if (!Number.isFinite(n)) return "—";
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${(n / 1e3).toFixed(1)}K`;
  return Math.round(n).toLocaleString();
}

export function useLiveNetwork() {
  const [snap, setSnap] = useState(state);
  useEffect(() => {
    listeners.add(setSnap);
    ensurePolling();
    setSnap(state);
    return () => listeners.delete(setSnap);
  }, []);
  return { ...snap, ...deriveMetrics(snap), refresh: refreshLiveNetwork };
}
