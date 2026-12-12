import React, { useEffect, useState } from "react";
import SwapQuoteCard from "../components/SwapQuoteCard";
import WalletBanner from "../components/WalletBanner";
import * as allocation from "../chain/allocation";
import * as apr from "../chain/apr";
import * as dex from "../chain/dex";
import { UERTH } from "../chain/config";
import { logoOf, ratio, symbolOf, toMacro } from "../chain/tokens";
import { formatAmount, formatApr, formatDuration } from "../utils/format";
import styles from "./Pages.module.css";

export default function Markets() {
  const [pools, setPools] = useState([]);
  const [swapFee, setSwapFee] = useState(0);
  const [unbondSec, setUnbondSec] = useState(0);
  const [lpShare, setLpShare] = useState(0);
  const [polBurns, setPolBurns] = useState({});
  const [auction, setAuction] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      dex.pools().catch(() => []),
      dex.swapFeePercent().catch(() => 0),
      dex.lpUnbondingSeconds().catch(() => 0),
      allocation.streamView(allocation.STREAM_GROUNDWORKS).catch(() => null),
      dex.polBurns().catch(() => ({})),
      dex.liquidityAuction().catch(() => null),
    ]).then(([ps, fee, unb, gw, burns, auc]) => {
      if (cancelled) return;
      setPools(ps);
      setSwapFee(fee);
      setUnbondSec(unb);
      setPolBurns(burns ?? {});
      setAuction(auc);
      if (gw) {
        const lpOpt = gw.options.find((o) => /lp|liquidity/i.test(o.handler || o.description));
        setLpShare(lpOpt ? ratio(lpOpt.amountAllocated, gw.totalWeight) : 0);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalTvlErth = pools.reduce((acc, p) => acc + toMacro(p.erthReserve, UERTH) * 2, 0);

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">x/dex · Hub-and-Spoke AMM</span>
          <h1 className="page-title">Markets &amp; Liquidity</h1>
          <p className="page-lead">
            Every pool pairs ERTH with one spoke token. Half of every swap fee stays with liquidity providers and half is burned permanently.
          </p>
        </div>
      </div>

      <WalletBanner
        title="Swap & provide shielded liquidity in Earth Wallet"
        description="Execute private swaps and manage shielded LP positions directly from your phone without exposing your address."
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Active Pools</span>
          <span className="stat-value">{pools.length}</span>
          <span className="stat-note">Hubbed on ERTH</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Combined Liquidity</span>
          <span className="stat-value">
            {totalTvlErth > 0 ? `${totalTvlErth.toLocaleString(undefined, { maximumFractionDigits: 0 })} ERTH` : "—"}
          </span>
          <span className="stat-note">2× hub ERTH reserves</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Swap Fee</span>
          <span className="stat-value">{swapFee ? `${swapFee}%` : "—"}</span>
          <span className="stat-note">50% to LPs · 50% burned</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">LP Unbonding Escrow</span>
          <span className="stat-value">{unbondSec ? formatDuration(unbondSec) : "—"}</span>
          <span className="stat-note">Continues earning until maturity</span>
        </div>
      </div>

      {/* Pools table */}
      <section className={`card ${styles.sectionGap}`}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Liquidity Pools</h2>
            <div className="card-subtitle">Live reserves, 14-day rolling volume, and estimated APR (fees + Groundworks LP stream)</div>
          </div>
        </div>
        {pools.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pool</th>
                  <th className="num">ERTH Reserve</th>
                  <th className="num">Token Reserve</th>
                  <th className="num">Spot Price</th>
                  <th className="num">14d Volume</th>
                  <th className="num">Fee APR</th>
                  <th className="num">Total APR</th>
                </tr>
              </thead>
              <tbody>
                {pools.map((p) => {
                  const rates = apr.aprFor(p, pools, lpShare, swapFee);
                  const spot =
                    Number(p.tokenReserve) > 0
                      ? toMacro(p.erthReserve, UERTH) / toMacro(p.tokenReserve, p.tokenDenom)
                      : null;
                  const pol = polBurns[p.id];
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="coin-chip">
                          <img src={logoOf(p.tokenDenom)} alt="" />
                          <div>
                            <div>ERTH / {symbolOf(p.tokenDenom)}</div>
                            {pol && BigInt(pol.sharesRemaining) > 0n && (
                              <span className="pill pill-sprout" style={{ marginTop: 4 }}>
                                POL burning
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="num">{formatAmount(p.erthReserve, UERTH)} ERTH</td>
                      <td className="num">
                        {formatAmount(p.tokenReserve, p.tokenDenom)} {symbolOf(p.tokenDenom)}
                      </td>
                      <td className="num">
                        {spot !== null ? `${spot.toLocaleString(undefined, { maximumFractionDigits: 4 })} ERTH` : "—"}
                      </td>
                      <td className="num">{formatAmount(p.volumeErth, UERTH)} ERTH</td>
                      <td className="num">{rates ? formatApr(rates.fee) : "—"}</td>
                      <td className="num" style={{ fontWeight: 600, color: "var(--sprout)" }}>
                        {rates ? formatApr(rates.total) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">{loading ? "Loading pools…" : "No liquidity pools found."}</div>
        )}
      </section>

      {/* Read-only swap quote simulator */}
      <SwapQuoteCard
        pools={pools}
        swapFeePercent={swapFee || null}
        className={styles.sectionGap}
      />

      {/* Genesis Liquidity Auction (if present) */}
      {auction && auction.status !== "AUCTION_STATUS_UNSPECIFIED" && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Genesis Liquidity Auction</h2>
              <div className="card-subtitle">One-shot bootstrapping of the initial reference pool</div>
            </div>
            <span className="pill pill-sprout">
              {auction.status.replace("AUCTION_STATUS_", "")}
            </span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-label">ERTH for Bidders</span>
              <span className="kv-value">{formatAmount(auction.erthForBidders, UERTH)} ERTH</span>
            </div>
            <div className="kv-row">
              <span className="kv-label">ERTH Paired in Pool</span>
              <span className="kv-value">{formatAmount(auction.erthForPool, UERTH)} ERTH</span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Total Raised</span>
              <span className="kv-value">
                {auction.bidDenom ? `${formatAmount(auction.totalRaised, auction.bidDenom)} ${symbolOf(auction.bidDenom)}` : "Pending bid denom"}
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
