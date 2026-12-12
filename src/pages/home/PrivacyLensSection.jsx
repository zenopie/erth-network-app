import React, { useState } from "react";
import { LockIcon } from "../../components/Icons";
import styles from "../Home.module.css";

const LENS = {
  claim: {
    label: "Daily ANML Claim",
    phone: [
      { k: "Passport data", v: "Never leaves your phone" },
      { k: "Daily mint", v: "+1 ANML · shielded note" },
      { k: "Proof", v: "Zero-knowledge membership ✓" },
    ],
    chain: [
      { k: "Who claimed", v: "Hidden", dim: true },
      { k: "Wallet address", v: "None (unsigned tx)", dim: true },
      { k: "Day nullifier", v: "Prevents double-claim only" },
    ],
  },
  stake: {
    label: "Private Staking",
    phone: [
      { k: "Stake note", v: "ERTH → private derth note" },
      { k: "Rewards", v: "Auto-compounding every epoch" },
      { k: "Validator", v: "Known only to your phone" },
    ],
    chain: [
      { k: "Delegator", v: "Hidden", dim: true },
      { k: "Your stake size", v: "Encrypted inside note", dim: true },
      { k: "Validator backing", v: "Public aggregate & live rate" },
    ],
  },
  vote: {
    label: "Anonymous Vote",
    phone: [
      { k: "Eligibility", v: "Proven from identity tree" },
      { k: "Ballot", v: "Caretaker or chain proposal" },
      { k: "Link to passport", v: "Cryptographically unlinked" },
    ],
    chain: [
      { k: "Voter identity", v: "Hidden", dim: true },
      { k: "Wallet balance", v: "Not exposed or required", dim: true },
      { k: "Public tally", v: "Live, auditable by anyone" },
    ],
  },
};

export default function PrivacyLensSection() {
  const [lens, setLens] = useState("claim");
  const activeLens = LENS[lens];

  return (
    <section className={styles.section}>
      <div className="container">
        <div className={styles.sectionHead}>
          <div className={styles.sectionHeadLeft}>
            <h2 className={styles.sectionTitle}>
              Private to you.
              <br />
              Verifiable by all.
            </h2>
            <p className={styles.sectionLead}>
              Zero-knowledge proofs keep your identity, balances, and votes hidden — while anyone can audit the protocol&apos;s totals and rules.
            </p>
          </div>
        </div>

        <div className="tab-bar" role="tablist">
          {Object.entries(LENS).map(([key, item]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={lens === key}
              onClick={() => setLens(key)}
              className={`tab-btn ${lens === key ? "tab-btn-active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className={styles.lensGrid}>
          <div className={styles.lensCardLight}>
            <div className={styles.lensBadgeLight}>
              <LockIcon size={14} /> What stays private
            </div>
            <div className={styles.lensRows}>
              {activeLens.phone.map((r) => (
                <div key={r.k} className={styles.lensRow}>
                  <span className={styles.lensKey}>{r.k}</span>
                  <span className={styles.lensVal}>{r.v}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.lensCardDark}>
            <div className={styles.lensBadgeDark}>What the chain verifies</div>
            <div className={styles.lensRows}>
              {activeLens.chain.map((r) => (
                <div key={r.k} className={styles.lensRowDark}>
                  <span className={styles.lensKeyDark}>{r.k}</span>
                  <span
                    className={`${styles.lensValDark} ${r.dim ? styles.lensRedacted : ""}`}
                  >
                    {r.v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
