import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import { CopyButton, formatDateTime } from "../components/ExplorerBits";
import * as handles from "../chain/handles";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./Pages.module.css";

export default function Handles() {
  const { connected, account, bindHandle } = useEarthWallet();
  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newHandle, setNewHandle] = useState("");
  const [binding, setBinding] = useState(false);
  const [bindTx, setBindTx] = useState("");
  const [bindError, setBindError] = useState("");

  useEffect(() => {
    let cancelled = false;
    handles.handleDirectory
      .verifiedAll()
      .then((map) => {
        if (!cancelled) {
          setEntries([...map.values()]);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const now = Math.floor(Date.now() / 1000);
  const filtered = useMemo(() => {
    const q = query.trim().replace(/^@/, "").toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => e.handle.includes(q));
  }, [entries, query]);

  const liveCount = useMemo(
    () => entries.filter((e) => e.verified && handles.statusAt(e, now) === handles.LIVE).length,
    [entries, now],
  );

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">x/personhood · Whole-Directory Client Search</span>
          <h1 className="page-title">Handle Directory</h1>
          <p className="page-lead">
            Human-readable <span className="mono">@handles</span> bound to shielded <span className="mono">erthz1…</span> addresses. The entire directory is downloaded and verified against the chain locally—searching never tells any server which handle you looked up.
          </p>
        </div>
      </div>

      <WalletBanner
        title="Claim your @handle or send to one from this web app"
        description="Connect Earth Wallet extension to bind your handle on chain and send shielded ERTH directly to any verified @handle."
      />

      {connected && (
        <section className={`card card-pad ${styles.sectionGap}`}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                {account?.handle ? `Your Handle: @${account.handle}` : "Claim Your @handle"}
              </h2>
              <p className="card-subtitle">
                Bind a human-readable handle to your shielded address using an anonymous membership proof.
              </p>
            </div>
            <form
              style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}
              onSubmit={async (ev) => {
                ev.preventDefault();
                setBindError("");
                setBindTx("");
                setBinding(true);
                try {
                  const res = await bindHandle({ handle: newHandle.trim().replace(/^@/, "") });
                  setBindTx(res?.txHash ?? "");
                  setNewHandle("");
                } catch (err) {
                  setBindError(err instanceof Error ? err.message : String(err));
                } finally {
                  setBinding(false);
                }
              }}
            >
              <input
                className={styles.input}
                style={{ width: 180 }}
                placeholder="@yourname"
                value={newHandle}
                onChange={(ev) => setNewHandle(ev.target.value)}
                required
              />
              <button type="submit" className="btn btn-primary" disabled={binding}>
                {binding ? "Proving…" : account?.handle ? "Update Handle" : "Claim Handle"}
              </button>
            </form>
          </div>
          {bindError && (
            <div className="banner-error" style={{ marginTop: 12, marginBottom: 0 }}>
              {bindError}
            </div>
          )}
          {bindTx && (
            <div style={{ marginTop: 12, fontSize: 13.5 }}>
              Handle transaction broadcast!{" "}
              <Link to={`/explorer/tx/${bindTx}`} className="inline-link mono">
                {bindTx.slice(0, 14)}… →
              </Link>
            </div>
          )}
        </section>
      )}

      {error && <div className="banner-error">Could not load handle directory: {error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Total Handles</span>
          <span className="stat-value">{entries.length.toLocaleString()}</span>
          <span className="stat-note">Verified against chain state</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active &amp; Verified</span>
          <span className="stat-value">{liveCount.toLocaleString()}</span>
          <span className="stat-note">Resolving to valid erthz1… addresses</span>
        </div>
      </div>

      <div className={styles.controlsRow}>
        <input
          className={`${styles.input} ${styles.searchInputWide}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter @handles locally in your browser…"
          aria-label="Filter handles"
        />
        <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>
          Showing {filtered.length.toLocaleString()} of {entries.length.toLocaleString()}
        </span>
      </div>

      <section className="card">
        {loading ? (
          <div className="empty-state">Downloading and verifying full directory…</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No matching handles found.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Handle</th>
                  <th>Status</th>
                  <th>Shielded Address</th>
                  <th className="num">Expires</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 200).map((e) => {
                  const st = handles.statusAt(e, now);
                  const ok = e.verified && st === handles.LIVE;
                  return (
                    <tr key={e.handle}>
                      <td style={{ fontWeight: 600 }}>@{e.handle}</td>
                      <td>
                        {ok ? (
                          <span className="pill pill-sprout">Live</span>
                        ) : !e.verified ? (
                          <span className="pill pill-danger" title={e.problem}>Unverified</span>
                        ) : st === handles.RENEWAL ? (
                          <span className="pill pill-warn">Renewal grace</span>
                        ) : (
                          <span className="pill pill-neutral">Free</span>
                        )}
                      </td>
                      <td className="mono" style={{ fontSize: 13 }}>
                        {ok ? handles.truncateAddress(e.address) : "—"}
                      </td>
                      <td className="num" style={{ fontSize: 13, color: "var(--ink-muted)" }}>
                        {formatDateTime(e.expiresAt)}
                      </td>
                      <td className="num">
                        {ok && (
                          <div style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                            <Link
                              className="btn btn-secondary btn-sm"
                              style={{ padding: "4px 10px", fontSize: 12 }}
                              to={`/wallet?to=${encodeURIComponent(e.address)}`}
                            >
                              Send
                            </Link>
                            <CopyButton value={e.address} label="Copy address" />
                            <Link className="inline-link" style={{ fontSize: 12.5 }} to={`/ref/${e.handle}`}>
                              Ref link
                            </Link>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
