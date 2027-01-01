import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CopyButton } from "../components/ExplorerBits";
import { UANML, UERTH } from "../chain/config";
import { symbolOf, toMicro } from "../chain/tokens";
import { decodePaymentDisclosure } from "../chain/viewingKeys";
import { formatAmount } from "../utils/format";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./Pages.module.css";

const SHIELDED_MEMO_MAX_BYTES = 512;
const PUBLIC_MEMO_MAX_BYTES = 256;

function isShieldedRecipient(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return false;
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) return false;
  return s.toLowerCase().startsWith("erthz1");
}

function utf8ByteLength(str) {
  return new TextEncoder().encode(str).length;
}

export default function Wallet() {
  const {
    installed,
    isInWalletBrowser,
    connected,
    connecting,
    syncing,
    account,
    error,
    connect,
    disconnect,
    sync,
    send,
    shield,
    supportsMethod,
    verifyPaymentDisclosure,
  } = useEarthWallet();
  const [searchParams] = useSearchParams();

  const [recipient, setRecipient] = useState(() => searchParams.get("to") ?? "");
  const [denom, setDenom] = useState(UERTH);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("shielded");
  const [memo, setMemo] = useState("");
  const [shieldAmount, setShieldAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [txNotice, setTxNotice] = useState(null);
  const [txError, setTxError] = useState("");
  const [disclosureInput, setDisclosureInput] = useState("");
  const [disclosureResult, setDisclosureResult] = useState(null);
  const [disclosureError, setDisclosureError] = useState("");
  const [verifyingDisclosure, setVerifyingDisclosure] = useState(false);

  useEffect(() => {
    const to = searchParams.get("to");
    if (to) {
      setRecipient(to);
      if (isShieldedRecipient(to)) setMode("shielded");
    }
  }, [searchParams]);

  const trimmedRecipient = recipient.trim();
  const recipientIsShielded = isShieldedRecipient(trimmedRecipient);
  const effectiveMode = recipientIsShielded ? "shielded" : mode;
  const isEncryptedMemo = recipientIsShielded;
  const maxMemoBytes = isEncryptedMemo ? SHIELDED_MEMO_MAX_BYTES : PUBLIC_MEMO_MAX_BYTES;
  const memoBytes = utf8ByteLength(memo.trim());

  const handleSend = async (e) => {
    e.preventDefault();
    setTxError("");
    setTxNotice(null);
    setBusy(true);
    try {
      const micro = toMicro(amount, denom);
      if (micro === "0") throw new Error("Enter an amount greater than 0.");
      const cleanMemo = memo.trim();
      if (utf8ByteLength(cleanMemo) > maxMemoBytes) {
        throw new Error(`Memo exceeds the ${maxMemoBytes}-byte UTF-8 limit.`);
      }
      const res = await send({
        recipient: trimmedRecipient,
        denom,
        amount: micro,
        mode: effectiveMode,
        memo: cleanMemo,
      });
      setTxNotice({
        label: "Transfer broadcast",
        txHash: res?.txHash,
        paymentDisclosure: res?.paymentDisclosure,
      });
      setAmount("");
      setMemo("");
    } catch (err) {
      setTxError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleShield = async (e) => {
    e.preventDefault();
    setTxError("");
    setTxNotice(null);
    setBusy(true);
    try {
      const micro = toMicro(shieldAmount, UERTH);
      if (micro === "0") throw new Error("Enter an ERTH amount to shield.");
      const res = await shield({ denom: UERTH, amount: micro });
      setTxNotice({ label: "ERTH shielded into private pool", txHash: res?.txHash });
      setShieldAmount("");
    } catch (err) {
      setTxError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyDisclosure = async (e) => {
    e.preventDefault();
    setDisclosureError("");
    setDisclosureResult(null);
    const trimmed = disclosureInput.trim();
    if (!trimmed) return;
    setVerifyingDisclosure(true);
    try {
      const parsed = decodePaymentDisclosure(trimmed);
      if (window.earth?.verifyPaymentDisclosure) {
        const verified = await verifyPaymentDisclosure(trimmed);
        setDisclosureResult({ ...parsed, verified });
      } else {
        setDisclosureResult({ ...parsed, verified: null });
      }
    } catch (err) {
      setDisclosureError(err instanceof Error ? err.message : String(err));
    } finally {
      setVerifyingDisclosure(false);
    }
  };

  if (!installed) {
    return (
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <span className="eyebrow">Earth Web App · Browser Extension</span>
            <h1 className="page-title">Connect Earth Wallet</h1>
            <p className="page-lead">
              Install the Earth Wallet browser extension to unlock private transfers, shielded swaps,
              daily ANML claims, Caretaker splits, and Human Assembly voting directly on this site.
            </p>
          </div>
        </div>

        <section className="card card-pad">
          <h2 className="card-title" style={{ marginBottom: 8 }}>
            Earth Wallet Extension not detected
          </h2>
          <p className="card-subtitle" style={{ marginBottom: 18 }}>
            Keys stay encrypted in your browser vault and every zero-knowledge UltraHonk proof is
            computed locally on your machine. You can import the exact same 12-word recovery phrase
            from Earth Wallet iOS or Android.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Re-check Extension
            </button>
            <Link to="/#get-app" className="btn btn-secondary">
              Get Mobile App
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (!connected || !account) {
    return (
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <span className="eyebrow">Earth Web App · Ready</span>
            <h1 className="page-title">Earth Wallet</h1>
            <p className="page-lead">
              Earth Wallet extension detected. Connect to view your public and shielded balances and
              transact directly across Markets, ANML, Governance, and Handles.
            </p>
          </div>
        </div>

        {error && <div className="banner-error">{error}</div>}

        <section className="card card-pad">
          <h2 className="card-title" style={{ marginBottom: 8 }}>
            Connect to earth-4
          </h2>
          <p className="card-subtitle" style={{ marginBottom: 18 }}>
            Approving connection lets this web app read your addresses and balances and request
            explicitly confirmed transactions in the extension popup.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={connecting}
            onClick={() => void connect()}
          >
            {connecting ? "Waiting for approval…" : "Connect Earth Wallet"}
          </button>
        </section>
      </div>
    );
  }

  const isRegistered = Boolean(account.isRegistered ?? account.registered);
  const shieldedErth = BigInt(
    account.shieldedBalances?.[UERTH] ?? account.shieldedErthUerth ?? "0",
  );
  const publicErth = BigInt(account.publicBalances?.[UERTH] ?? "0");
  const shieldedAnml = BigInt(
    account.shieldedBalances?.[UANML] ?? account.shieldedAnmlUanml ?? "0",
  );
  const canSend = supportsMethod("send");
  const canShield = supportsMethod("shield");
  const allDenoms = Array.from(
    new Set([
      UERTH,
      UANML,
      ...Object.keys(account.shieldedBalances ?? {}),
      ...Object.keys(account.publicBalances ?? {}),
    ]),
  );

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">
            {isRegistered ? "Verified Human · earth-4" : "Connected · earth-4"}
          </span>
          <h1 className="page-title">
            {account.name || "Earth Wallet"}
            {account.handle ? ` · @${account.handle}` : ""}
          </h1>
          <p className="page-lead">
            Manage shielded and transparent balances, move funds privately, or jump straight into{" "}
            <Link to="/markets" className="inline-link">
              Markets
            </Link>
            ,{" "}
            <Link to="/anml" className="inline-link">
              ANML
            </Link>
            , and{" "}
            <Link to="/govern" className="inline-link">
              Governance
            </Link>
            .
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={syncing}
            onClick={() => void sync()}
          >
            {syncing ? "Syncing Shielded Pool…" : "Sync Shielded Notes"}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void disconnect()}
          >
            Disconnect
          </button>
        </div>
      </div>

      {(error || txError) && <div className="banner-error">{txError || error}</div>}
      {txNotice && (
        <div
          className="card card-pad"
          style={{
            marginBottom: 20,
            borderColor: "rgba(31, 157, 85, 0.45)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong>{txNotice.label}</strong>
            {txNotice.txHash ? ` · ${txNotice.txHash.slice(0, 14)}…` : ""}
          </span>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            {txNotice.paymentDisclosure && (
              <CopyButton value={txNotice.paymentDisclosure} label="Copy erthpay1… Receipt" />
            )}
            {txNotice.txHash && (
              <Link to={`/explorer/tx/${txNotice.txHash}`} className="inline-link">
                View in Explorer →
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Shielded ERTH</span>
          <span className="stat-value">{formatAmount(shieldedErth.toString(), UERTH)} ERTH</span>
          <span className="stat-note">Private note pool ({account.noteCount ?? 0} notes)</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Public ERTH</span>
          <span className="stat-value">{formatAmount(publicErth.toString(), UERTH)} ERTH</span>
          <span className="stat-note">Transparent account balance</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Shielded ANML</span>
          <span className="stat-value">{formatAmount(shieldedAnml.toString(), UANML)} ANML</span>
          <span className="stat-note">Strictly shielded · never transparent</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Synced Height</span>
          <span className="stat-value">
            {account.verifiedHeight ? `#${account.verifiedHeight.toLocaleString()}` : "Not synced"}
          </span>
          <span className="stat-note">Verified against chain LCD</span>
        </div>
      </div>

      <div className={styles.grid2} style={{ marginTop: 24 }}>
        <section className="card card-pad">
          <h2 className="card-title" style={{ marginBottom: 4 }}>
            Send / Unshield
          </h2>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>
            Send privately to any <span className="mono">erthz1…</span> address, or send/unshield to{" "}
            <span className="mono">earth1…</span>.
          </p>
          {!canSend && isInWalletBrowser && (
            <p className="card-subtitle" style={{ marginBottom: 14 }}>
              Direct web transfers are disabled inside Earth Wallet&apos;s in-wallet browser. Use
              the native Wallet tab to send or unshield funds.
            </p>
          )}
          <form onSubmit={handleSend} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Recipient Address</span>
              <input
                className={`${styles.input} mono`}
                placeholder="erthz1… or earth1…"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                required
              />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Asset</span>
                <select
                  className={styles.select}
                  value={denom}
                  onChange={(e) => setDenom(e.target.value)}
                >
                  {allDenoms.map((d) => (
                    <option key={d} value={d}>
                      {symbolOf(d)}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Source Layer</span>
                <select
                  className={styles.select}
                  value={effectiveMode}
                  disabled={recipientIsShielded}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="shielded">Shielded (ZK)</option>
                  <option value="public">Public</option>
                </select>
              </label>
            </div>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Amount</span>
              <input
                className={styles.input}
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel} style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Memo (optional)</span>
                <span style={{ opacity: memoBytes > maxMemoBytes ? 1 : 0.65, color: memoBytes > maxMemoBytes ? "#ef4444" : undefined }}>
                  {memoBytes}/{maxMemoBytes}B
                </span>
              </span>
              <input
                className={styles.input}
                placeholder={
                  isEncryptedMemo
                    ? "Encrypted ZIP-302 memo (up to 512B)"
                    : "Optional public memo (published on-chain, up to 256B)"
                }
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || !canSend || memoBytes > maxMemoBytes}>
              {busy ? "Confirm in Extension…" : !canSend ? "Use Native Wallet Tab" : "Send"}
            </button>
          </form>
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <section className="card card-pad">
            <h2 className="card-title" style={{ marginBottom: 4 }}>
              Receive Addresses
            </h2>
            <p className="card-subtitle" style={{ marginBottom: 14 }}>
              Share your shielded address for private payments and ANML.
            </p>
            <div className="kv-list">
              <div className="kv-row" style={{ alignItems: "flex-start", gap: 10 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="kv-label" style={{ marginBottom: 4 }}>
                    Shielded Address (erthz1)
                  </div>
                  <div className="mono" style={{ fontSize: 12, wordBreak: "break-all" }}>
                    {account.shieldedAddress}
                  </div>
                </div>
                <CopyButton value={account.shieldedAddress} label="Copy" />
              </div>
              <div className="kv-row" style={{ alignItems: "flex-start", gap: 10 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="kv-label" style={{ marginBottom: 4 }}>
                    Public Address (earth1)
                  </div>
                  <div className="mono" style={{ fontSize: 12, wordBreak: "break-all" }}>
                    {account.address}
                  </div>
                </div>
                <CopyButton value={account.address} label="Copy" />
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="card-title" style={{ marginBottom: 4 }}>
              Shield Public ERTH
            </h2>
            <p className="card-subtitle" style={{ marginBottom: 14 }}>
              Available public ERTH: <strong>{formatAmount(publicErth.toString(), UERTH)} ERTH</strong>
            </p>
            <form onSubmit={handleShield} style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
              <label className={styles.field} style={{ flex: 1 }}>
                <span className={styles.fieldLabel}>Amount (ERTH)</span>
                <input
                  className={styles.input}
                  inputMode="decimal"
                  placeholder="10"
                  value={shieldAmount}
                  onChange={(e) => setShieldAmount(e.target.value)}
                  required
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy || !canShield}>
                {busy ? "Confirm…" : !canShield ? "Use Native App" : "Shield"}
              </button>
            </form>
          </section>

          <section className="card card-pad">
            <h2 className="card-title" style={{ marginBottom: 4 }}>
              Verify Payment Disclosure
            </h2>
            <p className="card-subtitle" style={{ marginBottom: 14 }}>
              Paste a per-transaction <span className="mono">erthpay1…</span> receipt to verify a
              shielded payment without exposing any viewing key.
            </p>
            <form
              onSubmit={handleVerifyDisclosure}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <input
                className={`${styles.input} mono`}
                placeholder="erthpay1…"
                value={disclosureInput}
                onChange={(e) => setDisclosureInput(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={verifyingDisclosure || !disclosureInput.trim()}
              >
                {verifyingDisclosure ? "Verifying on-chain…" : "Verify Receipt"}
              </button>
            </form>
            {disclosureError && (
              <div className="banner-error" style={{ marginTop: 12, marginBottom: 0 }}>
                {disclosureError}
              </div>
            )}
            {disclosureResult && (
              <div className="kv-list" style={{ marginTop: 12 }}>
                <div className="kv-row">
                  <span className="kv-label">Transaction</span>
                  <Link
                    to={`/explorer/tx/${disclosureResult.txHashHex}`}
                    className="inline-link mono"
                  >
                    {disclosureResult.txHashHex.slice(0, 12)}… (action #{disclosureResult.actionIndex})
                  </Link>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Recipient</span>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {disclosureResult.recipientAddress.slice(0, 16)}…
                    {disclosureResult.recipientAddress.slice(-8)}
                  </span>
                </div>
                {disclosureResult.verified ? (
                  <>
                    <div className="kv-row">
                      <span className="kv-label">Verified Amount</span>
                      <strong className="mono">
                        {formatAmount(
                          disclosureResult.verified.value,
                          disclosureResult.verified.denom,
                        )}{" "}
                        {symbolOf(disclosureResult.verified.denom)}
                      </strong>
                    </div>
                    {disclosureResult.verified.memoText && (
                      <div className="kv-row">
                        <span className="kv-label">Memo</span>
                        <span>{disclosureResult.verified.memoText}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="kv-row">
                    <span className="kv-label">Verification</span>
                    <span style={{ color: "#f59e0b", fontSize: 12 }}>
                      Structural decode only — NOT cryptographically verified on-chain (requires Earth Wallet desktop extension).
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
