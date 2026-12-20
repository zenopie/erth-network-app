import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AllocationSlateTable from "../components/AllocationSlateTable";
import WalletBanner from "../components/WalletBanner";
import * as allocation from "../chain/allocation";
import * as personhood from "../chain/personhood";
import { byBigDesc } from "../chain/tokens";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./Pages.module.css";

export default function CaretakerFund() {
  const { connected, setCaretaker } = useEarthWallet();
  const [view, setView] = useState(null);
  const [humans, setHumans] = useState(null);
  const [voters, setVoters] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [voteTx, setVoteTx] = useState("");
  const [voteErr, setVoteErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      allocation.streamView(allocation.STREAM_CARETAKER).catch(() => null),
      personhood.registrationCount().catch(() => null),
      personhood.caretakerVoterCount().catch(() => null),
    ]).then(([v, h, c]) => {
      if (cancelled) return;
      setView(v);
      setHumans(h);
      setVoters(c);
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
          <span className="eyebrow">Caretaker Pillar · 1 ERTH / sec · Persons Decide</span>
          <h1 className="page-title">Caretaker Fund</h1>
          <p className="page-lead">
            A permanent public-goods stream steered by one verified human, one anonymous vote. Buying ERTH gains zero weight here, and stake governance cannot reset this slate.
          </p>
        </div>
      </div>

      <WalletBanner
        title="Aim your Caretaker split directly from this web app"
        description="Connect Earth Wallet extension to direct 100% of your anonymous human Caretaker vote with a local zero-knowledge proof."
      />

      {connected && options.length > 0 && (
        <section className={`card card-pad ${styles.sectionGap}`}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                Direct Your Caretaker Vote
              </h2>
              <p className="card-subtitle">
                Choose an option below to allocate 100% of your anonymous human vote.
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <select
                className={styles.select}
                style={{ minWidth: 220 }}
                value={selectedId || String(options[0]?.id ?? "")}
                onChange={(e) => setSelectedId(e.target.value)}
                aria-label="Caretaker option"
              >
                {options.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    #{o.id} · {o.name || o.description || "Option"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={async () => {
                  setVoteErr("");
                  setVoteTx("");
                  setSubmitting(true);
                  try {
                    const id = Number(selectedId || options[0].id);
                    const res = await setCaretaker({
                      percentages: [{ optionId: id, percent: 100 }],
                    });
                    setVoteTx(res?.txHash ?? "");
                  } catch (err) {
                    setVoteErr(err instanceof Error ? err.message : String(err));
                  } finally {
                    setSubmitting(false);
                  }
                }}
              >
                {submitting ? "Proving Vote…" : "Cast Caretaker Vote"}
              </button>
            </div>
          </div>
          {voteErr && (
            <div className="banner-error" style={{ marginTop: 12, marginBottom: 0 }}>
              {voteErr}
            </div>
          )}
          {voteTx && (
            <div style={{ marginTop: 12, fontSize: 13.5 }}>
              Caretaker split submitted!{" "}
              <Link to={`/explorer/tx/${voteTx}`} className="inline-link mono">
                {voteTx.slice(0, 14)}… →
              </Link>
            </div>
          )}
        </section>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Emission Rate</span>
          <span className="stat-value">1 ERTH / sec</span>
          <span className="stat-note">86,400 ERTH / day · fixed constant</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active Caretaker Splits</span>
          <span className="stat-value">{voters != null ? voters.toLocaleString() : "—"}</span>
          <span className="stat-note">
            {humans != null ? `of ${humans.toLocaleString()} registered humans` : "One human, one vote"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Live Options</span>
          <span className="stat-value">{options.length}</span>
          <span className="stat-note">Epoch {view?.epoch ?? "—"}</span>
        </div>
      </div>

      <AllocationSlateTable
        subtitle="Share of the 1 ERTH/sec Caretaker stream by option"
        options={options}
        totalWeight={view?.totalWeight}
        loading={loading}
        loadingLabel="Loading Caretaker options…"
      />
    </div>
  );
}
