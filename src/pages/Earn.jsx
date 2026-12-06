import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import { ArrowRightIcon } from "../components/Icons";
import {
  formatApr,
  formatCompactReserve,
  useLiveNetwork,
} from "../chain/liveStore";
import styles from "./Pages.module.css";

export default function Earn() {
  const net = useLiveNetwork();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "liquidity" ? "liquidity" : "stake";
  const [quoteIn, setQuoteIn] = useState("100");
  const [erthToToken, setErthToToken] = useState(true);

  const setTab = (next) => {
    setParams(next === "liquidity" ? { tab: "liquidity" } : {}, { replace: true });
  };

  const activeValidators = useMemo(() => {
    return [...(net.validators ?? [])]
      .filter((v) => v.status === "BOND_STATUS_BONDED" || v.bonded)
      .sort((a, b) => Number(b.tokens ?? 0) - Number(a.tokens ?? 0));
  }, [net.validators]);

  const primaryPool = net.pools[0] ?? null;
  const primarySym = primaryPool
    ? primaryPool.tokenDenom.replace(/^u/, "").toUpperCase()
    : "ANML";

  // Simple constant-product preview quote for the primary pool
  const previewOut = useMemo(() => {
    if (!primaryPool) return null;
    const amt = parseFloat(quoteIn);
    if (!Number.isFinite(amt) || amt <= 0) return null;
    const rE = Number(primaryPool.erthReserve ?? 0) / 1e6;
    const rT = Number(primaryPool.tokenReserve ?? 0) / 1e6;
    if (!(rE > 0 && rT > 0)) return null;
    const feeFactor = 1 - (net.swapFeePercent ?? 0.3) / 100;
    const dx = amt * feeFactor;
    const out = erthToToken ? (rT * dx) / (rE + dx) : (rE * dx) / (rT + dx);
    return out;
  }, [primaryPool, quoteIn, erthToToken, net.swapFeePercent]);

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">Earn</h1>
          <p className="page-lead">
            Put ERTH to work privately — live staking rates and liquidity pools read straight from the chain.
          </p>
        </div>
        <Link to="/#get-app" className="btn btn-primary btn-sm">
          Earn in Earth Wallet <ArrowRightIcon size={14} />
        </Link>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Earn sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stake"}
          onClick={() => setTab("stake")}
          className={`tab-btn ${tab === "stake" ? "tab-btn-active" : ""}`}
        >
          Stake
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "liquidity"}
          onClick={() => setTab("liquidity")}
          className={`tab-btn ${tab === "liquidity" ? "tab-btn-active" : ""}`}
        >
          Liquidity
        </button>
      </div>

      {tab === "stake" ? (
        <div className="rise-in">
          <div className={styles.earnHero}>
            <div className={styles.earnHeroApr}>
              {net.stakingApr != null
                ? `Earn up to ${formatApr(net.stakingApr)} APR`
                : "Earn by staking ERTH"}
            </div>
            <div className={styles.earnHeroSub}>
              Auto-compounding · private rewards ·{" "}
              {net.unbondingDays != null ? `${net.unbondingDays}-day unbonding` : "shielded notes"}
            </div>
            <div className={styles.earnHeroStats}>
              <div className={styles.earnStat}>
                <span className={styles.earnStatVal}>
                  {net.bonded != null ? `${formatCompactReserve(net.bonded)} ERTH` : "—"}
                </span>
                <span className={styles.earnStatLabel}>Total bonded</span>
              </div>
              <div className={styles.earnStat}>
                <span className={styles.earnStatVal}>
                  {net.validatorsLoaded ? activeValidators.length : "—"}
                </span>
                <span className={styles.earnStatLabel}>Active validators</span>
              </div>
              <div className={styles.earnStat}>
                <span className={styles.earnStatVal}>25%</span>
                <span className={styles.earnStatLabel}>Protocol emissions</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Validators</div>
                <div className="card-subtitle">
                  Net APR after each validator&apos;s commission
                </div>
              </div>
              <Link to="/explorer/validators" className="inline-link">
                Full uptime →
              </Link>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Validator</th>
                    <th className="num">Commission</th>
                    <th className="num">Est. APR</th>
                    <th className="num">Bonded</th>
                  </tr>
                </thead>
                <tbody>
                  {!net.validatorsLoaded ? (
                    <tr>
                      <td colSpan={4} className="empty-state">
                        Loading validators…
                      </td>
                    </tr>
                  ) : activeValidators.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="empty-state">
                        No active validators found.
                      </td>
                    </tr>
                  ) : (
                    activeValidators.slice(0, 25).map((v) => {
                      const comm = Number(v.commission ?? 0);
                      const netApr = net.stakingApr != null ? net.stakingApr * (1 - comm) : null;
                      return (
                        <tr key={v.operator ?? v.moniker}>
                          <td>
                            <div style={{ fontWeight: 600 }}>
                              {v.moniker || v.operator}
                            </div>
                          </td>
                          <td className="num">{Math.round(comm * 100)}%</td>
                          <td className="num" style={{ color: "var(--sprout-ink)", fontWeight: 700 }}>
                            {netApr != null ? formatApr(netApr) : "—"}
                          </td>
                          <td className="num">
                            {formatCompactReserve(v.tokens ?? 0)} ERTH
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="rise-in">
          <div className={styles.earnHero}>
            <div className={styles.earnHeroApr}>
              {net.bestPoolApr != null
                ? `Earn up to ${formatApr(net.bestPoolApr)} APR`
                : "Provide liquidity"}
            </div>
            <div className={styles.earnHeroSub}>
              Swap fees + daily ERTH emissions · {net.swapFeePercent}% swap fee
            </div>
            <div className={styles.earnHeroStats}>
              <div className={styles.earnStat}>
                <span className={styles.earnStatVal}>{net.pools.length}</span>
                <span className={styles.earnStatLabel}>Active pools</span>
              </div>
              <div className={styles.earnStat}>
                <span className={styles.earnStatVal}>
                  {net.lpOptionShare > 0 ? `${Math.round(net.lpOptionShare * 100)}%` : "—"}
                </span>
                <span className={styles.earnStatLabel}>Groundworks LP share</span>
              </div>
              <div className={styles.earnStat}>
                <span className={styles.earnStatVal}>
                  {net.lpUnbondingSeconds > 0
                    ? `${Math.max(1, Math.round(net.lpUnbondingSeconds / 86400))}d`
                    : "—"}
                </span>
                <span className={styles.earnStatLabel}>Withdrawal wait</span>
              </div>
            </div>
          </div>

          <div className={`card ${styles.sectionGap}`}>
            <div className="card-header">
              <div>
                <div className="card-title">Pools</div>
                <div className="card-subtitle">
                  Half of every swap fee stays in the pool; the other half is burned
                </div>
              </div>
            </div>
            <div style={{ padding: "0 20px 18px" }}>
              {!net.poolsLoaded ? (
                <div className="empty-state">Loading pools…</div>
              ) : net.pools.length === 0 ? (
                <div className="empty-state">No pools listed yet.</div>
              ) : (
                net.pools.map((pool) => {
                  const sym = pool.tokenDenom.replace(/^u/, "").toUpperCase();
                  const apr = net.poolAprs[pool.id];
                  return (
                    <div key={pool.id} className={styles.poolRow}>
                      <div className="pair-mark">
                        <img src="/images/erth.png" alt="ERTH" />
                        <img
                          src={sym === "ANML" ? "/images/anml.png" : "/images/erth.png"}
                          alt={sym}
                        />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 17 }}>
                          ERTH / {sym}
                        </div>
                        <div style={{ fontSize: 13.5, color: "var(--ink-muted)", marginTop: 2 }}>
                          {formatCompactReserve(pool.erthReserve)} ERTH ·{" "}
                          {formatCompactReserve(pool.tokenReserve)} {sym}
                        </div>
                        {apr && (
                          <div style={{ fontSize: 12.5, color: "var(--ink-disabled)", marginTop: 2 }}>
                            {formatApr(apr.fee)} fees · {formatApr(apr.emission)} emissions
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: "var(--sprout-ink)" }} className="tabular">
                          {apr ? formatApr(apr.total) : "—"}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--ink-muted)", fontWeight: 600 }}>
                          APR
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {primaryPool && (
            <div className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
                <div>
                  <div className="card-title">Live Swap Quote Preview</div>
                  <div className="card-subtitle">
                    Read-only estimate on ERTH / {primarySym} · execute privately in Earth Wallet
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setErthToToken((v) => !v)}
                >
                  Flip {erthToToken ? `ERTH → ${primarySym}` : `${primarySym} → ERTH`}
                </button>
              </div>
              <div className={styles.simGrid}>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>
                    You pay ({erthToToken ? "ERTH" : primarySym})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={quoteIn}
                    onChange={(e) => setQuoteIn(e.target.value)}
                    className={styles.input}
                  />
                </div>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>
                    Estimated output ({erthToToken ? primarySym : "ERTH"})
                  </span>
                  <div className={styles.simResult} style={{ marginTop: 0, height: 42, padding: "0 14px" }}>
                    <span className={styles.simOutput}>
                      {previewOut != null
                        ? previewOut.toLocaleString(undefined, { maximumFractionDigits: 4 })
                        : "—"}
                    </span>
                  </div>
                </div>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Fee</span>
                  <div className={styles.simResult} style={{ marginTop: 0, height: 42, padding: "0 14px" }}>
                    <span>{net.swapFeePercent}%</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <WalletBanner
        title="Stake & provide liquidity privately"
        description="Private ERTH staking, shielded ERTH/ANML swaps, and LP deposits are proven locally on your phone in Earth Wallet."
      />
    </div>
  );
}
