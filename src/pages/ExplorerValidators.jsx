import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as explorer from "../chain/explorer";
import { UERTH } from "../chain/config";
import { formatAmount } from "../utils/formatUtils";
import { SearchBar, short } from "../components/ExplorerBits";

export default function ExplorerValidators() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([explorer.validators(), explorer.signingContext()])
      .then(([vs, ctx]) => {
        if (!cancelled) setData(explorer.validatorRows(vs, ctx));
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = data?.validators ?? [];
  const active = rows.filter((v) => v.bonded).length;

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">Consensus Set &amp; Uptime</span>
          <h1 className="page-title">Validators</h1>
          <p className="page-lead">
            Active and inactive validators, voting power, commission, and slashing-window signing uptime.
          </p>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}
      {error && <div className="banner-error">Could not load validators: {error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Active Validators</span>
          <span className="stat-value">{data ? active : "—"}</span>
          <span className="stat-note">{rows.length} total registered</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Bonded</span>
          <span className="stat-value">
            {data ? `${formatAmount(data.totalBonded, UERTH)} ERTH` : "—"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Slashing Window</span>
          <span className="stat-value">
            {data?.params?.signedBlocksWindow ? `${data.params.signedBlocksWindow.toLocaleString()} blocks` : "—"}
          </span>
        </div>
      </div>

      <section className="card">
        {!data ? (
          <div className="empty-state">Loading validators…</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No validators found.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Validator</th>
                  <th>Status</th>
                  <th className="num">Bonded ERTH</th>
                  <th className="num">Voting Power</th>
                  <th className="num">Commission</th>
                  <th className="num">Uptime</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.operator}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{v.moniker || short(v.operator, 16, 6)}</div>
                      <div className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                        {short(v.operator, 18, 8)}
                      </div>
                    </td>
                    <td>
                      {v.tombstoned ? (
                        <span className="pill pill-danger">Tombstoned</span>
                      ) : v.jailed ? (
                        <span className="pill pill-danger">Jailed</span>
                      ) : v.bonded ? (
                        <span className="pill pill-sprout">Bonded</span>
                      ) : (
                        <span className="pill pill-neutral">Unbonded</span>
                      )}
                    </td>
                    <td className="num">{formatAmount(v.tokens, UERTH)} ERTH</td>
                    <td className="num">{v.votingPower.toFixed(2)}%</td>
                    <td className="num">{(v.commission * 100).toFixed(1)}%</td>
                    <td className="num">
                      {v.uptime !== null ? `${v.uptime.toFixed(2)}%` : "—"}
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
