import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as explorer from "../chain/explorer";
import { symbolOf } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import { SearchBar } from "../components/ExplorerBits";

export default function ExplorerBurns() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    explorer
      .burns()
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">Deflationary Accounting</span>
          <h1 className="page-title">Protocol Burns</h1>
          <p className="page-lead">
            Permanent token destruction recorded by the chain: half of every DEX swap fee, continuous ANML buybacks, and protocol-owned liquidity retirement.
          </p>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}
      {error && <div className="banner-error">Could not load burns: {error}</div>}

      <div className="stat-grid">
        {(data?.total ?? []).map((c) => (
          <div key={c.denom} className="stat-card">
            <span className="stat-label">Total {symbolOf(c.denom)} Burned</span>
            <span className="stat-value">
              {formatAmount(c.amount, c.denom)} {symbolOf(c.denom)}
            </span>
          </div>
        ))}
        {data && data.total.length === 0 && (
          <div className="stat-card">
            <span className="stat-label">Total Burned</span>
            <span className="stat-value">0</span>
            <span className="stat-note">No burns recorded yet</span>
          </div>
        )}
      </div>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Burns by Source</h2>
        </div>
        {!data ? (
          <div className="empty-state">Loading burn ledger…</div>
        ) : data.bySource.length === 0 ? (
          <div className="empty-state">No burns recorded yet.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Mechanism</th>
                  <th className="num">Amount Burned</th>
                </tr>
              </thead>
              <tbody>
                {data.bySource.map((b) => (
                  <tr key={b.source}>
                    <td style={{ fontWeight: 600 }}>{explorer.burnSourceLabel(b.source)}</td>
                    <td style={{ color: "var(--ink-secondary)", fontSize: 13.5 }}>
                      {explorer.burnSourceNote(b.source) || b.source}
                    </td>
                    <td className="num">
                      {b.amount.map((c) => `${formatAmount(c.amount, c.denom)} ${symbolOf(c.denom)}`).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
