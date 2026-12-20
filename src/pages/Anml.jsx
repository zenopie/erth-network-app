import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import * as bank from "../chain/bank";
import * as dex from "../chain/dex";
import * as personhood from "../chain/personhood";
import * as shielded from "../chain/shielded";
import { UANML, UERTH } from "../chain/config";
import { toMacro } from "../chain/tokens";
import { formatAmount } from "../utils/format";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./Pages.module.css";

export default function Anml() {
  const [data, setData] = useState({ loading: true });
  const { installed, connected, account, connect, claimAnml } = useEarthWallet();
  const [claimDays, setClaimDays] = useState(1);
  const [claiming, setClaiming] = useState(false);
  const [claimTx, setClaimTx] = useState("");
  const [claimError, setClaimError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      bank.supplyOrNull(UANML).catch(() => null),
      shielded.turnstiles().catch(() => []),
      dex.poolForToken(UANML).catch(() => null),
      personhood.registrationCount().catch(() => null),
    ]).then(([supply, turnstiles, pool, humans]) => {
      if (cancelled) return;
      const anmlTurnstile = (turnstiles ?? []).find((t) => t.denom === UANML) ?? null;
      setData({ loading: false, supply, anmlTurnstile, pool, humans });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const erthPerAnml =
    data.pool && Number(data.pool.tokenReserve) > 0
      ? toMacro(data.pool.erthReserve, UERTH) / toMacro(data.pool.tokenReserve, UANML)
      : null;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">Individual Pillar · 1 ERTH / sec Buyback &amp; Burn</span>
          <h1 className="page-title">ANML — Proof of Personhood</h1>
          <p className="page-lead">
            Every registered human can mint 1 shielded ANML per day. ANML exists strictly inside the shielded pool—never on transparent accounts—and is continuously bought back and burned using the Individual pillar&rsquo;s 1 ERTH/sec stream.
          </p>
        </div>
      </div>

      <WalletBanner
        title="Claim 1 ANML every day directly from this web app"
        description="Connect Earth Wallet extension (with your passport-registered phrase) to claim up to 7 days of shielded ANML in a single local zero-knowledge proof."
      />

      {connected && (
        <section className={`card card-pad ${styles.sectionGap}`}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                Claim Daily Shielded ANML
              </h2>
              <p className="card-subtitle">
                Your shielded ANML:{" "}
                <strong>
                  {formatAmount(account?.shieldedBalances?.[UANML] ?? "0", UANML)} ANML
                </strong>{" "}
                · {account?.isRegistered ? "Verified human ready to claim" : "Import a passport-registered recovery phrase to claim"}
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <select
                className={styles.select}
                style={{ width: "auto" }}
                value={claimDays}
                onChange={(e) => setClaimDays(Number(e.target.value))}
                aria-label="Days to claim"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {d} {d === 1 ? "day" : "days"} ({d} ANML)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary"
                disabled={claiming}
                onClick={async () => {
                  setClaimError("");
                  setClaimTx("");
                  setClaiming(true);
                  try {
                    const res = await claimAnml({ days: claimDays });
                    setClaimTx(res?.txHash ?? "");
                  } catch (err) {
                    setClaimError(err instanceof Error ? err.message : String(err));
                  } finally {
                    setClaiming(false);
                  }
                }}
              >
                {claiming ? "Proving Claim…" : `Claim ${claimDays} ANML`}
              </button>
            </div>
          </div>
          {claimError && (
            <div className="banner-error" style={{ marginTop: 12, marginBottom: 0 }}>
              {claimError}
            </div>
          )}
          {claimTx && (
            <div style={{ marginTop: 12, fontSize: 13.5 }}>
              Claim broadcast!{" "}
              <Link to={`/explorer/tx/${claimTx}`} className="inline-link mono">
                {claimTx.slice(0, 14)}… →
              </Link>
            </div>
          )}
        </section>
      )}
      {!connected && installed && (
        <div style={{ marginBottom: 18 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void connect()}>
            Connect Earth Wallet to Claim ANML
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Total ANML Supply</span>
          <span className="stat-value">
            {data.supply ? `${formatAmount(data.supply, UANML)} ANML` : "—"}
          </span>
          <span className="stat-note">Held across shielded notes &amp; AMM pool</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Shielded Pool Held</span>
          <span className="stat-value">
            {data.anmlTurnstile ? `${formatAmount(data.anmlTurnstile.held, UANML)} ANML` : "—"}
          </span>
          <span className="stat-note">Turnstile in minus out</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">AMM Spot Price</span>
          <span className="stat-value">
            {erthPerAnml !== null ? `${erthPerAnml.toLocaleString(undefined, { maximumFractionDigits: 4 })} ERTH` : "—"}
          </span>
          <span className="stat-note">Per 1 ANML in ERTH/ANML pool</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Verified Humans</span>
          <span className="stat-value">
            {data.humans != null ? data.humans.toLocaleString() : "—"}
          </span>
          <span className="stat-note">Eligible for 1 ANML / day</span>
        </div>
      </div>

      <div className={styles.grid2}>
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">ERTH / ANML Pool</h2>
              <div className="card-subtitle">Where the 1 ERTH/sec Individual buyback executes</div>
            </div>
            <Link to="/markets" className="inline-link" style={{ fontSize: 13.5 }}>
              Markets →
            </Link>
          </div>
          {data.pool ? (
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-label">Pool ID</span>
                <span className="kv-value mono">#{data.pool.id}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">ERTH Reserve</span>
                <span className="kv-value">{formatAmount(data.pool.erthReserve, UERTH)} ERTH</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">ANML Reserve</span>
                <span className="kv-value">{formatAmount(data.pool.tokenReserve, UANML)} ANML</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">14-day Volume</span>
                <span className="kv-value">{formatAmount(data.pool.volumeErth, UERTH)} ERTH</span>
              </div>
            </div>
          ) : (
            <div className="empty-state">{data.loading ? "Loading pool…" : "ERTH/ANML pool not found."}</div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">How ANML Works</h2>
              <div className="card-subtitle">Guaranteed by protocol rule—never a grant</div>
            </div>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-label">Daily mint</span>
              <span className="kv-value">1 ANML per registered human per UTC day (claim up to 7-day runs in one proof)</span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Buyback stream</span>
              <span className="kv-value">1 ERTH/sec (86,400 ERTH/day) buys ANML and burns it permanently</span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Privacy guarantee</span>
              <span className="kv-value">Bank send restrictions keep ANML strictly shielded; claims use anonymous membership proofs</span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Burn history</span>
              <span className="kv-value">
                <Link to="/explorer/burns" className="inline-link">Inspect all on-chain burns →</Link>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
