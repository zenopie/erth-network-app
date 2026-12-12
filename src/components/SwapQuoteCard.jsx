import React, { useEffect, useMemo, useState } from "react";
import * as dex from "../chain/dex";
import { UERTH } from "../chain/config";
import { symbolOf, toMicro } from "../chain/tokens";
import { formatAmount } from "../utils/format";
import styles from "../pages/Pages.module.css";

/**
 * Shared read-only swap quote calculator backed by x/dex exact quoting
 * (live `/earth/dex/v1/simulate_swap_exact_in` with exact BigInt AMM fallback).
 */
export default function SwapQuoteCard({
  pools = [],
  swapFeePercent = null,
  title = "Swap Quote Simulator",
  subtitle,
  className = "",
}) {
  const denoms = useMemo(
    () => [...new Set([UERTH, ...pools.map((p) => p.tokenDenom)])],
    [pools],
  );

  const [fromDenom, setFromDenom] = useState(UERTH);
  const [toDenom, setToDenom] = useState(() => pools[0]?.tokenDenom ?? "");
  const [amountIn, setAmountIn] = useState("100");
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    if (!toDenom && pools.length) {
      setToDenom(pools[0].tokenDenom);
    }
  }, [pools, toDenom]);

  useEffect(() => {
    let cancelled = false;
    const micro = toMicro(amountIn, fromDenom);
    if (!toDenom || fromDenom === toDenom || micro === "0") {
      setQuote(null);
      return;
    }
    dex
      .quoteSwap(micro, fromDenom, toDenom)
      .then((q) => !cancelled && setQuote(q))
      .catch(() => !cancelled && setQuote(null));
    return () => {
      cancelled = true;
    };
  }, [amountIn, fromDenom, toDenom]);

  if (denoms.length < 2) return null;

  const flip = () => {
    setFromDenom(toDenom);
    setToDenom(fromDenom);
  };

  return (
    <section className={`card card-pad ${className}`.trim()}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2 className="card-title" style={{ marginBottom: 4 }}>
            {title}
          </h2>
          <p className="card-subtitle">
            {subtitle ?? (
              <>
                Exact read-only quote computed against live pool reserves via{" "}
                <span className="mono">x/dex</span>.
              </>
            )}
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={flip}>
          Flip {symbolOf(fromDenom)} → {symbolOf(toDenom)}
        </button>
      </div>

      <div className={styles.simGrid}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Amount In</span>
          <input
            className={styles.input}
            value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            inputMode="decimal"
            placeholder="100"
          />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>From</span>
          <select
            className={styles.select}
            value={fromDenom}
            onChange={(e) => setFromDenom(e.target.value)}
          >
            {denoms.map((d) => (
              <option key={d} value={d}>
                {symbolOf(d)}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>To</span>
          <select
            className={styles.select}
            value={toDenom}
            onChange={(e) => setToDenom(e.target.value)}
          >
            {denoms.map((d) => (
              <option key={d} value={d}>
                {symbolOf(d)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.simResult}>
        <div>
          <div className="stat-label">Estimated Output</div>
          <div className={styles.simOutput}>
            {quote
              ? `${formatAmount(quote.outputAmount, toDenom)} ${symbolOf(toDenom)}`
              : fromDenom === toDenom
                ? "Pick two different assets"
                : "—"}
          </div>
        </div>
        {quote && (
          <div
            style={{
              display: "flex",
              gap: 20,
              flexWrap: "wrap",
              fontSize: 13.5,
              color: "var(--ink-secondary)",
            }}
          >
            <span>
              Fee: <strong>{formatAmount(quote.feeErth, UERTH)} ERTH</strong>
              {swapFeePercent ? ` (${swapFeePercent}%)` : ""}
            </span>
            <span>
              Burned: <strong>{formatAmount(quote.burnedErth, UERTH)} ERTH</strong>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
