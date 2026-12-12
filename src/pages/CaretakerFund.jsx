import React, { useEffect, useState } from "react";
import AllocationSlateTable from "../components/AllocationSlateTable";
import WalletBanner from "../components/WalletBanner";
import * as allocation from "../chain/allocation";
import * as personhood from "../chain/personhood";
import { byBigDesc } from "../chain/tokens";

export default function CaretakerFund() {
  const [view, setView] = useState(null);
  const [humans, setHumans] = useState(null);
  const [voters, setVoters] = useState(null);
  const [loading, setLoading] = useState(true);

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
        title="Aim your Caretaker split in Earth Wallet"
        description="Registered humans choose any split across options using an anonymous membership proof on their phone."
      />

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
