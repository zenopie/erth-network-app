import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProposalStatusPill from "../components/ProposalStatusPill";
import WalletBanner from "../components/WalletBanner";
import * as assembly from "../chain/assembly";
import * as gov from "../chain/gov";
import { UERTH } from "../chain/config";
import { percentString, sumBig } from "../chain/tokens";
import { formatAmount } from "../utils/format";
import { formatDateTime } from "../components/ExplorerBits";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./Pages.module.css";

export default function Governance() {
  const { connected, voteProposal } = useEarthWallet();
  const [items, setItems] = useState([]);
  const [removals, setRemovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState(null);
  const [voteNotice, setVoteNotice] = useState(null);
  const [voteError, setVoteError] = useState("");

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
        title="Vote privately in the Human Assembly directly from your browser"
        description="Connect Earth Wallet extension to cast anonymous human governance votes with local zero-knowledge proofs."
      />

      {voteError && <div className="banner-error">{voteError}</div>}
      {voteNotice && (
        <div className="card card-pad" style={{ marginBottom: 18 }}>
          Vote cast on Proposal #{voteNotice.proposalId}!{" "}
          {voteNotice.txHash && (
            <Link to={`/explorer/tx/${voteNotice.txHash}`} className="inline-link mono">
              {voteNotice.txHash.slice(0, 14)}… →
            </Link>
          )}
        </div>
      )}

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
                  <ProposalStatusPill status={p.status} />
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

                {connected && p.status === "PROPOSAL_STATUS_VOTING_PERIOD" && (
                  <div
                    style={{
                      marginTop: 14,
                      paddingTop: 14,
                      borderTop: "1px solid var(--border)",
                      display: "flex",
                      gap: 10,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: 13, color: "var(--ink-muted)", marginRight: "auto" }}>
                      Cast anonymous Human Assembly vote:
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={votingId === p.id}
                      onClick={async () => {
                        setVoteError("");
                        setVoteNotice(null);
                        setVotingId(p.id);
                        try {
                          const res = await voteProposal({
                            proposalId: p.id,
                            option: 1,
                            round: p.ballot?.round ?? 0,
                          });
                          setVoteNotice({ proposalId: p.id, txHash: res?.txHash ?? "" });
                        } catch (err) {
                          setVoteError(err instanceof Error ? err.message : String(err));
                        } finally {
                          setVotingId(null);
                        }
                      }}
                    >
                      {votingId === p.id ? "Proving…" : "Vote YES"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={votingId === p.id}
                      onClick={async () => {
                        setVoteError("");
                        setVoteNotice(null);
                        setVotingId(p.id);
                        try {
                          const res = await voteProposal({
                            proposalId: p.id,
                            option: 2,
                            round: p.ballot?.round ?? 0,
                          });
                          setVoteNotice({ proposalId: p.id, txHash: res?.txHash ?? "" });
                        } catch (err) {
                          setVoteError(err instanceof Error ? err.message : String(err));
                        } finally {
                          setVotingId(null);
                        }
                      }}
                    >
                      Vote NO
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
