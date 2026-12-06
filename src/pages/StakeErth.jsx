import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import * as shieldedStaking from "../chain/shieldedStaking";
import * as staking from "../chain/staking";
import { UERTH } from "../chain/config";
import { formatAmount, formatDuration } from "../utils/formatUtils";
import { formatDateTime, short } from "../components/ExplorerBits";

export default function StakeErth() {
  const [epoch, setEpoch] = useState(null);
  const [bonded, setBonded] = useState(null);
  const [unbondDays, setUnbondDays] = useState(21);
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      shieldedStaking.epoch().catch(() => null),
      staking.totalBonded().catch(() => null),
      staking.unbondingDays().catch(() => 21),
      shieldedStaking.validators().catch(() => null),
    ]).then(([ep, b, ud, vs]) => {
      if (cancelled) return;
      setEpoch(ep);
      setBonded(b);
      setUnbondDays(ud);
      setQuotes(vs?.validators ?? []);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = quotes.filter((v) => v.bonded);
  const secondsLeft = epoch?.endTime ? Math.max(0, epoch.endTime - Math.floor(Date.now() / 1000)) : 0;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">Investor Pillar · 1 ERTH / sec Base Staking</span>
          <h1 className="page-title">Validators &amp; Private Staking</h1>
          <p className="page-lead">
            Delegators stake privately using shielded stake notes (<span className="mono">derth</span>). Rewards compound into each validator&rsquo;s exchange rate every epoch—nobody can see who delegated or how much.
          </p>
        </div>
        <Link to="/explorer/validators" className="btn btn-secondary btn-sm">
          Validator uptime →
        </Link>
      </div>

      <WalletBanner
        title="Stake ERTH privately in Earth Wallet"
        description="Delegate, redelegate, and unbond straight from your shielded balance. Matured unbondings return automatically as shielded notes."
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Total Bonded</span>
          <span className="stat-value">{bonded ? `${formatAmount(bonded, UERTH)} ERTH` : "—"}</span>
          <span className="stat-note">Self-bond + shielded staking pool</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active Validators</span>
          <span className="stat-value">{active.length}</span>
          <span className="stat-note">{quotes.length} total tracked books</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Current Epoch</span>
          <span className="stat-value">{epoch ? `#${epoch.number.toLocaleString()}` : "—"}</span>
          <span className="stat-note">
            {secondsLeft > 0 ? `Ends in ${formatDuration(secondsLeft)}` : epoch?.endTime ? formatDateTime(epoch.endTime) : "Compounding cadence"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Unbonding Period</span>
          <span className="stat-value">{unbondDays} days</span>
          <span className="stat-note">Paid back as a shielded note</span>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Validator Staking Books</h2>
            <div className="card-subtitle">Live <span className="mono">derth</span> exchange rates and backing across validators</div>
          </div>
        </div>
        {quotes.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Validator</th>
                  <th>Status</th>
                  <th className="num">Total Tokens</th>
                  <th className="num">Private Backing</th>
                  <th className="num">derth Rate</th>
                  <th className="num">Commission</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((v) => {
                  const comm = Number(v.staking?.commission?.commission_rates?.rate ?? 0);
                  const refusal = shieldedStaking.refusalReason(v);
                  return (
                    <tr key={v.validator}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{v.moniker || short(v.validator, 16, 6)}</div>
                        <div className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                          {short(v.validator, 18, 8)}
                        </div>
                      </td>
                      <td>
                        {v.bonded && v.delegatable ? (
                          <span className="pill pill-sprout">Active</span>
                        ) : v.jailed || v.tombstoned ? (
                          <span className="pill pill-danger">{refusal || "Jailed"}</span>
                        ) : (
                          <span className="pill pill-warn">{refusal || "Inactive"}</span>
                        )}
                      </td>
                      <td className="num">{formatAmount(v.tokens, UERTH)} ERTH</td>
                      <td className="num">{formatAmount(v.backing, UERTH)} ERTH</td>
                      <td className="num mono">{v.rate ? v.rate.toFixed(6) : "—"}</td>
                      <td className="num">{v.staking ? `${(comm * 100).toFixed(1)}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">{loading ? "Loading validators…" : "No validators found."}</div>
        )}
      </section>
    </div>
  );
}
