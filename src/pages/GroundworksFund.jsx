import React, { useEffect, useState } from "react";
import AllocationSlateTable from "../components/AllocationSlateTable";
import WalletBanner from "../components/WalletBanner";
import * as allocation from "../chain/allocation";
import * as assembly from "../chain/assembly";
import * as shieldedStaking from "../chain/shieldedStaking";
import { UERTH } from "../chain/config";
import { byBigDesc } from "../chain/tokens";
import { formatAmount } from "../utils/format";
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

      <AllocationSlateTable
        subtitle="Live weights and accrued ERTH across Groundworks options"
        options={options}
        totalWeight={view?.totalWeight}
        loading={loading}
        loadingLabel="Loading Groundworks options…"
        showWeight
        className={styles.sectionGap}
      />
    </div>
  );
}
