import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import * as dex from "../chain/dex";
import { UANML, UERTH } from "../chain/config";
import { symbolOf, toMicro } from "../chain/tokens";
import { formatAmount } from "../utils/format";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "../pages/Pages.module.css";

/**
 * Interactive x/dex swap card: live exact quotes + 1-click execution via Earth Wallet Extension.
 */
export default function SwapQuoteCard({
  pools = [],
  swapFeePercent = null,
  title = "Swap",
  subtitle,
  className = "",
}) {
  const { installed, connected, connecting, account, connect, swap } = useEarthWallet();

  const denoms = useMemo(
    () => [...new Set([UERTH, ...pools.map((p) => p.tokenDenom)])],
    [pools],
  );

  const [fromDenom, setFromDenom] = useState(UERTH);
  const [toDenom, setToDenom] = useState(() => pools[0]?.tokenDenom ?? "");
  const [amountIn, setAmountIn] = useState("100");
  const [slippageBps, setSlippageBps] = useState(100); // 1%
  const [swapMode, setSwapMode] = useState("shielded");
  const [quote, setQuote] = useState(null);
  const [swapping, setSwapping] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [txError, setTxError] = useState("");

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

  const canPublicBuyAnml = toDenom === UANML && fromDenom !== UANML;
  const effectiveMode = canPublicBuyAnml ? swapMode : "shielded";
  const fromShielded = account?.shieldedBalances?.[fromDenom] ?? "0";
  const fromPublic = account?.publicBalances?.[fromDenom] ?? "0";

  const executeSwap = async () => {
    setTxError("");
    setTxHash("");
    if (!connected) {
      await connect();
      return;
    }
    if (!quote) return;
    const microIn = toMicro(amountIn, fromDenom);
    const outBig = BigInt(quote.outputAmount);
    const minOut = (outBig * BigInt(10_000 - slippageBps)) / 10_000n;
    setSwapping(true);
    try {
      const res = await swap({
        denomIn: fromDenom,
        amountIn: microIn,
        denomOut: toDenom,
        minAmountOut: (minOut > 0n ? minOut : 1n).toString(),
        mode: effectiveMode,
      });
      setTxHash(res?.txHash ?? "");
    } catch (err) {
      setTxError(err instanceof Error ? err.message : String(err));
    } finally {
      setSwapping(false);
    }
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
                Live exact quotes &amp; shielded swap execution via{" "}
                <span className="mono">x/dex</span>.
              </>
            )}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {canPublicBuyAnml && (
            <select
              className={styles.select}
              style={{ width: "auto", padding: "6px 10px", fontSize: 12.5 }}
              value={swapMode}
              onChange={(e) => setSwapMode(e.target.value)}
              aria-label="Swap funding source"
            >
              <option value="shielded">Shielded Balance (ZK)</option>
              <option value="public">Public Balance → Shielded ANML</option>
            </select>
          )}
          <select
            className={styles.select}
            style={{ width: "auto", padding: "6px 10px", fontSize: 12.5 }}
            value={slippageBps}
            onChange={(e) => setSlippageBps(Number(e.target.value))}
            aria-label="Max slippage"
          >
            <option value={50}>0.5% slippage</option>
            <option value={100}>1.0% slippage</option>
            <option value={200}>2.0% slippage</option>
          </select>
          <button type="button" className="btn btn-secondary btn-sm" onClick={flip}>
            Flip {symbolOf(fromDenom)} → {symbolOf(toDenom)}
          </button>
        </div>
      </div>

      <div className={styles.simGrid}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>
            Amount In
            {connected && (
              <span style={{ float: "right", fontWeight: 500, color: "var(--ink-muted)" }}>
                Avail:{" "}
                {formatAmount(
                  effectiveMode === "public" ? fromPublic : fromShielded,
                  fromDenom,
                )}{" "}
                {symbolOf(fromDenom)}
              </span>
            )}
          </span>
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

      {txError && (
        <div className="banner-error" style={{ marginTop: 14, marginBottom: 0 }}>
          {txError}
        </div>
      )}
      {txHash && (
        <div
          style={{
            marginTop: 14,
            padding: "10px 14px",
            borderRadius: 10,
            background: "rgba(31, 157, 85, 0.1)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 13.5,
          }}
        >
          <span>Swap broadcast!</span>
          <Link to={`/explorer/tx/${txHash}`} className="inline-link mono">
            {txHash.slice(0, 14)}… →
          </Link>
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        {connected ? (
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={swapping || !quote || fromDenom === toDenom}
            onClick={() => void executeSwap()}
          >
            {swapping
              ? effectiveMode === "shielded"
                ? "Proving & Swapping…"
                : "Swapping…"
              : `Swap ${amountIn || "0"} ${symbolOf(fromDenom)} → ${symbolOf(toDenom)}`}
          </button>
        ) : installed ? (
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={connecting}
            onClick={() => void connect()}
          >
            {connecting ? "Connecting…" : "Connect Earth Wallet to Swap"}
          </button>
        ) : (
          <Link to="/wallet" className="btn btn-secondary" style={{ width: "100%" }}>
            Install Earth Wallet Extension to Swap
          </Link>
        )}
      </div>
    </section>
  );
}
