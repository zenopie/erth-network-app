import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import * as allocation from "../chain/allocation";
import * as assembly from "../chain/assembly";
import * as shieldedStaking from "../chain/shieldedStaking";
import { UERTH } from "../chain/config";
import { byBigDesc, percentString } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import { short } from "../components/ExplorerBits";
import styles from "./Pages.module.css";

export default function GroundworksFund() {
  const [view, setView] = useState(null);
  const [votes, setVotes] = useState([]);
  const [removals, setRemovals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      allocation.streamView(allocation.STREAM_GROUNDWORKS).catch(() => null),
      shieldedStaking.groundworksVotes().catch(() => []),
      assembly.removalBallots().catch(() => []),
    ]).then(([v, gv, rems]) => {
      if (cancelled) return;
      setView(v);
      setVotes(gv ?? []);
      setRemovals(rems ?? []);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const options = [...(view?.options ?? [])]
    .filter((o) => !o.removed)
    .sort((a, b) => byBigDesc(a.amountAllocated, b.amountAllocated));

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">Groundworks Pillar · 1 ERTH / sec · Capital Decides</span>
          <h1 className="page-title">Groundworks Fund</h1>
          <p className="page-lead">
            A permanent shared stream steered continuously by bonded ERTH—from private stake notes and validator self-bond. The human Assembly can remove any option by ballot without a stake veto.
          </p>
        </div>
      </div>

      <WalletBanner
        title="Direct Groundworks from your private stake in Earth Wallet"
        description="Vote in place with your shielded stake notes—your validator and split are public while your identity stays hidden."
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Emission Rate</span>
          <span className="stat-value">1 ERTH / sec</span>
          <span className="stat-note">86,400 ERTH / day · fixed constant</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Voting Weight</span>
          <span className="stat-value">
            {view?.totalWeight ? `${formatAmount(view.totalWeight, UERTH)} ERTH` : "—"}
          </span>
          <span className="stat-note">Epoch {view?.epoch ?? "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Stake-Note Votes</span>
          <span className="stat-value">{votes.length.toLocaleString()}</span>
          <span className="stat-note">Active private positions</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Open Removal Ballots</span>
          <span className="stat-value">{removals.length}</span>
          <span className="stat-note">Human Assembly check</span>
        </div>
      </div>

      <section className={`card ${styles.sectionGap}`}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Allocation Slate</h2>
            <div className="card-subtitle">Live weights and accrued ERTH across Groundworks options</div>
          </div>
        </div>
        {options.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Option</th>
                  <th>Recipient</th>
                  <th className="num">Weight</th>
                  <th className="num">Share</th>
                  <th className="num">Accrued ERTH</th>
                </tr>
              </thead>
              <tbody>
                {options.map((o) => {
                  const pct = percentString(o.amountAllocated, view?.totalWeight ?? "0") ?? "0.0";
                  return (
                    <tr key={o.id}>
                      <td className="mono">#{o.id}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{o.description || o.handler || `Option #${o.id}`}</div>
                        <div style={{ width: 160, marginTop: 6 }}>
                          <div className="bar-track">
                            <div className="bar-fill" style={{ width: `${Math.min(100, Number(pct))}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="mono" style={{ fontSize: 13 }}>
                        {o.recipient ? (
                          <Link className="inline-link" to={`/explorer/account/${o.recipient}`}>
                            {short(o.recipient, 12, 6)}
                          </Link>
                        ) : (
                          <span className="pill pill-neutral">{o.handler || "Integrated"}</span>
                        )}
                      </td>
                      <td className="num">{formatAmount(o.amountAllocated, UERTH)}</td>
                      <td className="num" style={{ fontWeight: 600 }}>{pct}%</td>
                      <td className="num">{formatAmount(o.accumulated, UERTH)} ERTH</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">{loading ? "Loading Groundworks options…" : "No active options."}</div>
        )}
      </section>
    </div>
  );
}
