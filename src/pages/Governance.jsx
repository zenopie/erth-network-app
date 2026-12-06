import React, { useEffect, useState } from "react";
import WalletBanner from "../components/WalletBanner";
import * as assembly from "../chain/assembly";
import * as gov from "../chain/gov";
import { UERTH } from "../chain/config";
import { percentString, sumBig } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import { formatDateTime } from "../components/ExplorerBits";
import styles from "./Pages.module.css";

function statusPill(status) {
  switch (status) {
    case "PROPOSAL_STATUS_VOTING_PERIOD":
      return <span className="pill pill-sprout">Voting Open</span>;
    case "PROPOSAL_STATUS_PASSED":
      return <span className="pill pill-sprout">Passed</span>;
    case "PROPOSAL_STATUS_REJECTED":
    case "PROPOSAL_STATUS_FAILED":
      return <span className="pill pill-danger">{status.replace("PROPOSAL_STATUS_", "")}</span>;
    case "PROPOSAL_STATUS_DEPOSIT_PERIOD":
      return <span className="pill pill-warn">Deposit Period</span>;
    default:
      return <span className="pill pill-neutral">{status.replace("PROPOSAL_STATUS_", "")}</span>;
  }
}

export default function Governance() {
  const [items, setItems] = useState([]);
  const [removals, setRemovals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      gov.proposals(50).catch(() => []),
      assembly.removalBallots().catch(() => []),
    ]).then(async ([props, rems]) => {
      if (cancelled) return;
      setRemovals(rems ?? []);
      const enriched = await Promise.all(
        (props ?? []).map(async (p) => {
          const isVoting = p.status === "PROPOSAL_STATUS_VOTING_PERIOD";
          const [liveStake, human, ballot] = await Promise.all([
            isVoting ? gov.tally(p.id).catch(() => null) : Promise.resolve(null),
            assembly.proposalTally(p.id).catch(() => null),
            isVoting ? assembly.ballotInputs({ proposalId: p.id }).catch(() => null) : Promise.resolve(null),
          ]);
          return { ...p, stakeTally: liveStake ?? p.finalTally, humanTally: human, ballot };
        }),
      );
      if (!cancelled) {
        setItems(enriched);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">x/gov + x/assembly · Bicameral Governance</span>
          <h1 className="page-title">Governance</h1>
          <p className="page-lead">
            Every governance proposal must pass both chambers: bonded stake (<span className="mono">x/gov</span>) and two-thirds of anonymous human votes cast (<span className="mono">x/assembly</span>, three-quarters for expedited proposals).
          </p>
        </div>
      </div>

      <WalletBanner
        title="Vote privately in the Human Assembly or with Stake Notes"
        description="Human Assembly votes and private stake votes are cast with zero-knowledge proofs inside Earth Wallet."
      />

      {removals.length > 0 && (
        <section className={`card ${styles.sectionGap}`}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Open Groundworks Removal Ballots</h2>
              <div className="card-subtitle">Human Assembly-only ballots to remove a captured Groundworks option</div>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Option ID</th>
                  <th className="num">Yes</th>
                  <th className="num">No</th>
                  <th className="num">Closes</th>
                </tr>
              </thead>
              <tbody>
                {removals.map((b) => (
                  <tr key={b.ballotId}>
                    <td className="mono">Option #{b.optionId}</td>
                    <td className="num">{b.yes.toLocaleString()}</td>
                    <td className="num">{b.no.toLocaleString()}</td>
                    <td className="num">{formatDateTime(b.closesAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {loading ? (
        <div className="card empty-state">Loading proposals…</div>
      ) : items.length === 0 ? (
        <div className="card empty-state">No governance proposals have been submitted on this chain yet.</div>
      ) : (
        <div className={styles.proposalList}>
          {items.map((p) => {
            const st = p.stakeTally;
            const stTotal = sumBig([st.yes, st.abstain, st.no, st.noWithVeto]);
            const stYesPct = percentString(st.yes, stTotal) ?? "0.0";
            const ht = p.humanTally;
            const hTotal = ht ? ht.yes + ht.no : 0;
            const hYesPct = hTotal > 0 ? ((ht.yes / hTotal) * 100).toFixed(1) : "0.0";

            return (
              <article key={p.id} className={styles.proposalCard}>
                <div className={styles.proposalTop}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className={styles.proposalId}>PROPOSAL #{p.id}</span>
                    {p.expedited && <span className="pill pill-warn">Expedited · 75%</span>}
                    {p.messages.map((m, i) => (
                      <span key={i} className="pill pill-neutral mono">{m}</span>
                    ))}
                  </div>
                  {statusPill(p.status)}
                </div>

                <h2 className={styles.proposalTitle}>{p.title}</h2>
                {p.summary && <p className={styles.proposalSummary}>{p.summary}</p>}

                <div className={styles.chamberGrid}>
                  <div className={styles.chamberBox}>
                    <div className={styles.chamberHead}>
                      <span>Stake Chamber (x/gov)</span>
                      <span className="tabular">{stYesPct}% Yes</span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, Number(stYesPct))}%` }} />
                    </div>
                    <div className={styles.tallyRow}>
                      <span>Yes: {formatAmount(st.yes, UERTH)}</span>
                      <span>No: {formatAmount(st.no, UERTH)}</span>
                      <span>Abstain: {formatAmount(st.abstain, UERTH)}</span>
                      <span>Veto: {formatAmount(st.noWithVeto, UERTH)}</span>
                    </div>
                  </div>

                  <div className={styles.chamberBox}>
                    <div className={styles.chamberHead}>
                      <span>Human Assembly (x/assembly)</span>
                      <span className="tabular">
                        {ht ? `${hYesPct}% Yes (${hTotal} vote${hTotal === 1 ? "" : "s"})` : "No votes"}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, Number(hYesPct))}%` }} />
                    </div>
                    <div className={styles.tallyRow}>
                      <span>Yes: {ht?.yes ?? 0}</span>
                      <span>No: {ht?.no ?? 0}</span>
                      <span>Threshold: {p.expedited ? "75%" : "66.7%"}</span>
                    </div>
                  </div>
                </div>

                <div className={styles.metaRow}>
                  <span>Deposit: {formatAmount(p.totalDeposit, UERTH)} ERTH</span>
                  {p.votingEndTime && <span>Voting ends: {formatDateTime(p.votingEndTime)}</span>}
                  {p.ballot?.excludedCountry && (
                    <span style={{ color: "var(--warn-ink)" }}>
                      Excluded country: {p.ballot.excludedCountry}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
