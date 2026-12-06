import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import { ArrowRightIcon } from "../components/Icons";
import { useLiveNetwork } from "../chain/liveStore";
import styles from "./Pages.module.css";

function StreamPanel({ title, subtitle, stream }) {
  const options = (stream?.options ?? []).filter((o) => !o.removed);
  const total = Number(stream?.totalWeight ?? 0);
  const sorted = [...options].sort(
    (a, b) => Number(b.amountAllocated ?? 0) - Number(a.amountAllocated ?? 0),
  );

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">{title}</div>
          <div className="card-subtitle">{subtitle}</div>
        </div>
        <span className="pill pill-sprout">25% of emissions</span>
      </div>
      <div style={{ padding: "8px 24px 24px", display: "flex", flexDirection: "column", gap: 18 }}>
        {!stream ? (
          <div className="empty-state">Loading live stream…</div>
        ) : sorted.length === 0 ? (
          <div className="empty-state">No active options in this stream yet.</div>
        ) : (
          sorted.map((opt) => {
            const w = Number(opt.amountAllocated ?? 0);
            const pct = total > 0 ? (w / total) * 100 : 0;
            return (
              <div key={opt.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 6 }}>
                  <div style={{ fontWeight: 650, fontSize: 15.5, color: "var(--ink)" }}>
                    {opt.displayName || opt.description || opt.handler || `Option #${opt.id}`}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "var(--sprout-ink)" }} className="tabular">
                    {pct >= 1 ? `${pct.toFixed(1)}%` : pct > 0 ? `${pct.toFixed(2)}%` : "0%"}
                  </div>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const STATUS_LABELS = {
  PROPOSAL_STATUS_VOTING_PERIOD: { text: "Open for voting", cls: "pill-sprout" },
  PROPOSAL_STATUS_PASSED: { text: "Passed", cls: "pill-sprout" },
  PROPOSAL_STATUS_REJECTED: { text: "Rejected", cls: "pill-danger" },
  PROPOSAL_STATUS_DEPOSIT_PERIOD: { text: "Deposit period", cls: "pill-warn" },
  PROPOSAL_STATUS_FAILED: { text: "Failed", cls: "pill-danger" },
};

export default function GovernHub() {
  const net = useLiveNetwork();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get("tab");
  const tab =
    rawTab === "groundworks" || rawTab === "proposals" ? rawTab : "caretaker";

  const setTab = (next) => {
    setParams(next === "caretaker" ? {} : { tab: next }, { replace: true });
  };

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">Govern</h1>
          <p className="page-lead">
            Public money and chain upgrades are transparent to inspect and voted on anonymously from Earth Wallet.
          </p>
        </div>
        <Link to="/#get-app" className="btn btn-primary btn-sm">
          Vote in Earth Wallet <ArrowRightIcon size={14} />
        </Link>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Governance sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "caretaker"}
          onClick={() => setTab("caretaker")}
          className={`tab-btn ${tab === "caretaker" ? "tab-btn-active" : ""}`}
        >
          Caretaker Fund
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "groundworks"}
          onClick={() => setTab("groundworks")}
          className={`tab-btn ${tab === "groundworks" ? "tab-btn-active" : ""}`}
        >
          Groundworks Fund
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "proposals"}
          onClick={() => setTab("proposals")}
          className={`tab-btn ${tab === "proposals" ? "tab-btn-active" : ""}`}
        >
          Proposals
        </button>
      </div>

      {tab === "caretaker" && (
        <div className="rise-in">
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">Voting rule</span>
              <span className="stat-value">1 person · 1 vote</span>
              <span className="stat-note">Anonymous proof of personhood</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Active voters</span>
              <span className="stat-value">
                {net.caretakerVoters != null ? net.caretakerVoters.toLocaleString() : "—"}
              </span>
              <span className="stat-note">Verified humans steering this stream</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Verified humans</span>
              <span className="stat-value">
                {net.humans != null ? net.humans.toLocaleString() : "—"}
              </span>
              <span className="stat-note">Eligible in the identity tree</span>
            </div>
          </div>

          <StreamPanel
            title="Caretaker Fund Allocations"
            subtitle="Live weights across all active Caretaker recipients"
            stream={net.caretaker}
          />
        </div>
      )}

      {tab === "groundworks" && (
        <div className="rise-in">
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">Voting rule</span>
              <span className="stat-value">Directed by stake</span>
              <span className="stat-note">Weighted by private ERTH stake</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">LP rewards share</span>
              <span className="stat-value" style={{ color: "var(--sprout-ink)" }}>
                {net.lpOptionShare > 0 ? `${Math.round(net.lpOptionShare * 100)}%` : "0%"}
              </span>
              <span className="stat-note">Flows directly to DEX pool APR</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Active options</span>
              <span className="stat-value">
                {net.groundworks?.options
                  ? net.groundworks.options.filter((o) => !o.removed).length
                  : "—"}
              </span>
              <span className="stat-note">Continuously rebalanced</span>
            </div>
          </div>

          <StreamPanel
            title="Groundworks Fund Allocations"
            subtitle="Live weights across liquidity, infrastructure, and ecosystem options"
            stream={net.groundworks}
          />
        </div>
      )}

      {tab === "proposals" && (
        <div className="rise-in">
          <div className={styles.proposalList}>
            {!net.proposalsLoaded ? (
              <div className="card empty-state">Loading chain proposals…</div>
            ) : net.proposals.length === 0 ? (
              <div className="card empty-state">No chain proposals submitted yet.</div>
            ) : (
              net.proposals.map((p) => {
                const badge = STATUS_LABELS[p.status] ?? {
                  text: p.status.replace("PROPOSAL_STATUS_", ""),
                  cls: "pill-neutral",
                };
                return (
                  <div key={p.id} className={styles.proposalCard}>
                    <div className={styles.proposalTop}>
                      <span className={styles.proposalId}>Proposal #{p.id}</span>
                      <span className={`pill ${badge.cls}`}>{badge.text}</span>
                    </div>
                    <div className={styles.proposalTitle}>{p.title}</div>
                    {p.summary && (
                      <p className={styles.proposalSummary}>
                        {p.summary.length > 260 ? `${p.summary.slice(0, 260)}…` : p.summary}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <div style={{ marginTop: 18 }}>
            <Link to="/governance" className="inline-link">
              View detailed bicameral tallies →
            </Link>
          </div>
        </div>
      )}

      <WalletBanner
        title="Cast your vote anonymously"
        description="Caretaker allocations, Groundworks splits, and Human Assembly ballots are proven privately on your phone."
      />
    </div>
  );
}
