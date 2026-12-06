import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import * as bank from "../chain/bank";
import * as explorer from "../chain/explorer";
import * as staking from "../chain/staking";
import { UERTH } from "../chain/config";
import { logoOf, symbolOf } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import { CopyButton, SearchBar, short } from "../components/ExplorerBits";
import styles from "./Pages.module.css";

export default function ExplorerAccount() {
  const { address } = useParams();
  const canonical = explorer.routeAddress(address);
  const [bals, setBals] = useState({});
  const [dels, setDels] = useState([]);
  const [rewards, setRewards] = useState("0");
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!canonical) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      bank.balances(canonical).catch(() => ({})),
      staking.delegations(canonical).catch(() => []),
      staking.totalRewards(canonical).catch(() => "0"),
    ]).then(([b, d, r]) => {
      if (cancelled) return;
      setBals(b);
      setDels(d);
      setRewards(r);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [canonical]);

  const rows = Object.entries(bals);

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">Transparent Account</span>
          <h1 className="page-title mono" style={{ fontSize: "clamp(19px, 2.8vw, 26px)" }}>
            {canonical ? short(canonical, 16, 10) : "Invalid Address"}
          </h1>
          {canonical && (
            <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="mono" style={{ fontSize: 13, color: "var(--ink-muted)" }}>{canonical}</span>
              <CopyButton value={canonical} label="Copy address" />
            </div>
          )}
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}

      {!canonical ? (
        <div className="card empty-state">Not a valid Earth transparent address.</div>
      ) : loading ? (
        <div className="card empty-state">Loading account…</div>
      ) : (
        <div className={styles.grid2}>
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Transparent Balances</h2>
            </div>
            {rows.length ? (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Asset</th>
                      <th className="num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([denom, amt]) => (
                      <tr key={denom}>
                        <td>
                          <span className="coin-chip">
                            <img src={logoOf(denom)} alt="" />
                            <span>{symbolOf(denom)}</span>
                          </span>
                        </td>
                        <td className="num">{formatAmount(amt, denom)} {symbolOf(denom)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">No transparent balances on this address.</div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Transparent Delegations</h2>
                <div className="card-subtitle">Pending rewards: {formatAmount(rewards, UERTH)} ERTH</div>
              </div>
            </div>
            {dels.length ? (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Validator</th>
                      <th className="num">Bonded</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dels.map((d) => (
                      <tr key={d.validator}>
                        <td className="mono" style={{ fontSize: 13 }}>{short(d.validator, 18, 8)}</td>
                        <td className="num">{formatAmount(d.amount, UERTH)} ERTH</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">No transparent delegations (private staking uses shielded notes).</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
