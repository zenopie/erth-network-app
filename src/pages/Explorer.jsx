import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as explorer from "../chain/explorer";
import * as personhood from "../chain/personhood";
import * as shielded from "../chain/shielded";
import { EARTH_CHAIN_ID } from "../chain/config";
import { SearchBar, short, timeAgo } from "../components/ExplorerBits";
import { FlameIcon, GlobeIcon, ShieldIcon, UsersIcon } from "../components/Icons";
import styles from "./Pages.module.css";

const REFRESH_MS = 6000;

export default function Explorer() {
  const [blocks, setBlocks] = useState([]);
  const [txs, setTxs] = useState([]);
  const [monikers, setMonikers] = useState({});
  const [humans, setHumans] = useState(null);
  const [notes, setNotes] = useState(null);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    explorer.proposerMonikers().then((m) => !cancelled && setMonikers(m)).catch(() => {});
    personhood.registrationCount().then((c) => !cancelled && setHumans(c)).catch(() => {});
    shielded.tree().then((t) => !cancelled && setNotes(t?.size ?? null)).catch(() => {});

    const load = async () => {
      const b = await explorer.recentBlocks(12);
      if (cancelled) return;
      setBlocks(b);
      setError("");
      const res = await explorer.recentTxs(10, b);
      if (!cancelled) setTxs(Array.isArray(res) ? res : (res?.txs ?? []));
    };

    load().catch((err) => !cancelled && setError(err.message));
    const id = setInterval(() => load().catch(() => {}), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const latest = blocks[0] ?? null;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">Public Ledger Inspector</span>
          <h1 className="page-title">Chain Explorer</h1>
          <p className="page-lead">
            Inspect live blocks, transactions, validators, burns, shielded pool turnstiles, and aggregate global registrations.
          </p>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}
      {error && <div className="banner-error">Could not reach node: {error}</div>}

      <div className={styles.subnavRow}>
        <Link to="/explorer/registrations" className={styles.subLink}>
          <GlobeIcon size={15} /> Global Registrations
        </Link>
        <Link to="/explorer/shielded" className={styles.subLink}>
          <ShieldIcon size={15} /> Shielded Pool
        </Link>
        <Link to="/explorer/validators" className={styles.subLink}>
          <UsersIcon size={15} /> Validators
        </Link>
        <Link to="/explorer/burns" className={styles.subLink}>
          <FlameIcon size={15} /> Burns
        </Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Latest Block</span>
          <span className="stat-value">
            {latest ? `#${latest.height.toLocaleString()}` : "—"}
          </span>
          <span className="stat-note">{latest ? timeAgo(latest.time) : "Waiting for node"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Chain ID</span>
          <span className="stat-value mono" style={{ fontSize: 21 }}>
            {latest?.chainId ?? EARTH_CHAIN_ID}
          </span>
          <span className="stat-note">Auto-refreshes every 6s</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Registered Humans</span>
          <span className="stat-value">{humans != null ? humans.toLocaleString() : "—"}</span>
          <span className="stat-note">
            <Link to="/explorer/registrations" className="inline-link">View map →</Link>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Shielded Notes</span>
          <span className="stat-value">{notes != null ? notes.toLocaleString() : "—"}</span>
          <span className="stat-note">
            <Link to="/explorer/shielded" className="inline-link">View turnstiles →</Link>
          </span>
        </div>
      </div>

      <div className={styles.grid2}>
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Blocks</h2>
          </div>
          {blocks.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Height</th>
                    <th>Proposer</th>
                    <th className="num">Txs</th>
                    <th className="num">Age</th>
                  </tr>
                </thead>
                <tbody>
                  {blocks.map((b) => {
                    const prop = monikers[b.proposer] || short(b.proposer, 10, 6);
                    return (
                      <tr key={b.height}>
                        <td className="mono">
                          <Link className="inline-link" to={`/explorer/block/${b.height}`}>
                            #{b.height.toLocaleString()}
                          </Link>
                        </td>
                        <td>{prop}</td>
                        <td className="num">{b.txCount}</td>
                        <td className="num" style={{ color: "var(--ink-muted)", fontSize: 13 }}>
                          {timeAgo(b.time)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">Loading recent blocks…</div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Transactions</h2>
          </div>
          {txs.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hash</th>
                    <th>Messages</th>
                    <th className="num">Block</th>
                    <th className="num">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.map((t) => (
                    <tr key={t.hash}>
                      <td className="mono" style={{ fontSize: 13 }}>
                        <Link className="inline-link" to={`/explorer/tx/${t.hash}`}>
                          {short(t.hash, 8, 6)}
                        </Link>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {(t.types.length ? t.types : ["Tx"]).slice(0, 2).map((ty, i) => (
                            <span key={i} className="pill pill-neutral mono">{ty}</span>
                          ))}
                        </div>
                      </td>
                      <td className="num mono">
                        <Link className="inline-link" to={`/explorer/block/${t.height}`}>
                          #{t.height.toLocaleString()}
                        </Link>
                      </td>
                      <td className="num">
                        <span className={`pill ${t.success ? "pill-sprout" : "pill-danger"}`}>
                          {t.success ? "OK" : `Err ${t.code}`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">No transactions in the recent block window.</div>
          )}
        </section>
      </div>
    </div>
  );
}
