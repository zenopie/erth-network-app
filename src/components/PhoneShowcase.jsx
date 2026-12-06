import React, { useState } from "react";
import { LockIcon, ShieldIcon } from "./Icons";
import styles from "./PhoneShowcase.module.css";

const TABS = [
  { id: "wallet", label: "Wallet" },
  { id: "earn", label: "Earn" },
  { id: "swap", label: "Swap" },
  { id: "govern", label: "Govern" },
];

export default function PhoneShowcase() {
  const [tab, setTab] = useState("wallet");
  const [claimState, setClaimState] = useState("ready"); // ready | proving | done
  const [caretakerSplit, setCaretakerSplit] = useState(60);

  const handleDemoClaim = () => {
    if (claimState !== "ready") return;
    setClaimState("proving");
    setTimeout(() => setClaimState("done"), 520);
  };

  const anmlBalance = claimState === "done" ? "49.00" : "48.00";

  return (
    <div className={styles.stage}>
      <div className={styles.aura} />
      <div className={styles.frame} aria-label="Interactive Earth Wallet preview">
        <div className={styles.screen}>
          <div className={styles.statusBar}>
            <span>9:41</span>
            <span className={styles.island} />
            <span>5G</span>
          </div>

          <div className={styles.appHeader}>
            <div className={styles.appBrand}>
              <img src="/images/logo.png" alt="" />
              <span>Earth Wallet</span>
            </div>
            <span className={styles.verifiedPill}>
              <ShieldIcon size={12} />
              Verified Human
            </span>
          </div>

          <div className={styles.body} key={tab}>
            {tab === "wallet" && (
              <>
                <div className={styles.heroCard}>
                  <div className={styles.heroLabel}>
                    <span>Shielded Balance</span>
                    <span className={styles.shieldTag}>
                      <LockIcon size={11} />
                      Notes only
                    </span>
                  </div>
                  <div className={styles.balanceRow}>
                    <span className={styles.balanceNum}>1,420.50</span>
                    <span className={styles.balanceUnit}>ERTH</span>
                  </div>
                  <div className={styles.subBalance}>
                    <span>{anmlBalance} ANML shielded</span>
                    <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                      @you
                    </span>
                  </div>
                  <div className={styles.actionRow}>
                    <span className={styles.mockBtnPrimary}>Send Private</span>
                    <span className={styles.mockBtnSoft}>Receive</span>
                  </div>
                </div>

                <div className={`${styles.claimCard} ${claimState === "done" ? styles.claimCardDone : ""}`}>
                  <img src="/images/coin/ANML.png" alt="" className={styles.claimCoin} />
                  <div className={styles.claimText}>
                    <div className={styles.claimTitle}>
                      {claimState === "done"
                        ? "Today’s ANML claimed"
                        : claimState === "proving"
                          ? "Proving locally…"
                          : "Daily ANML ready"}
                    </div>
                    <div className={styles.claimSub}>
                      {claimState === "done"
                        ? "Shielded note minted · Proof verified"
                        : "1.00 ANML · Anonymous Noir proof"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDemoClaim}
                    className={`${styles.claimBtn} ${claimState === "done" ? styles.claimBtnDone : ""}`}
                    disabled={claimState !== "ready"}
                  >
                    {claimState === "done" ? "Done ✓" : claimState === "proving" ? "…" : "Claim"}
                  </button>
                </div>

                <div className={styles.listCard}>
                  <div className={styles.listHeader}>Sealed Local Activity</div>
                  {claimState === "done" && (
                    <div className={styles.listRow}>
                      <div className={styles.listRowLeft}>
                        <span className={styles.listTitle}>ANML Daily Claim</span>
                        <span className={styles.listSub}>Noir proof · Just now</span>
                      </div>
                      <span className={styles.listRight}>+1.00 ANML</span>
                    </div>
                  )}
                  <div className={styles.listRow}>
                    <div className={styles.listRowLeft}>
                      <span className={styles.listTitle}>Private Transfer</span>
                      <span className={styles.listSub}>177B encrypted note · 2h ago</span>
                    </div>
                    <span className={styles.listRightDark}>−25.0 ERTH</span>
                  </div>
                  {claimState !== "done" && (
                    <div className={styles.listRow}>
                      <div className={styles.listRowLeft}>
                        <span className={styles.listTitle}>ANML Daily Claim</span>
                        <span className={styles.listSub}>Proven on device · Yesterday</span>
                      </div>
                      <span className={styles.listRight}>+1.00 ANML</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === "earn" && (
              <>
                <div className={styles.heroCard}>
                  <div className={styles.heroLabel}>
                    <span>Private Stake Notes</span>
                    <span className={styles.shieldTag}>
                      <LockIcon size={11} />
                      Owner hidden
                    </span>
                  </div>
                  <div className={styles.balanceRow}>
                    <span className={styles.balanceNum}>850.00</span>
                    <span className={styles.balanceUnit}>ERTH</span>
                  </div>
                  <div className={styles.subBalance}>
                    <span>Auto-compounding via derth rate</span>
                  </div>
                </div>

                <div className={styles.listCard}>
                  <div className={styles.listHeader}>Shielded Delegations</div>
                  <div className={styles.listRow}>
                    <div className={styles.listRowLeft}>
                      <span className={styles.listTitle}>Active Validator Book</span>
                      <span className={styles.listSub}>13-month vintage · Live</span>
                    </div>
                    <span className={styles.listRight}>1.0412×</span>
                  </div>
                  <div className={styles.listRow}>
                    <div className={styles.listRowLeft}>
                      <span className={styles.listTitle}>Groundworks Split</span>
                      <span className={styles.listSub}>Votes in place without owner link</span>
                    </div>
                    <span className={styles.listRightDark}>Active</span>
                  </div>
                  <div className={styles.listRow}>
                    <div className={styles.listRowLeft}>
                      <span className={styles.listTitle}>Unbonding Payout</span>
                      <span className={styles.listSub}>Returns directly as shielded ERTH</span>
                    </div>
                    <span className={styles.listRightDark}>Private</span>
                  </div>
                </div>
              </>
            )}

            {tab === "swap" && (
              <>
                <div className={styles.heroCard}>
                  <div className={styles.heroLabel}>
                    <span>Shielded AMM Swap</span>
                    <span className={styles.shieldTag}>50% fee burned</span>
                  </div>

                  <div className={styles.swapBox}>
                    <div className={styles.swapLeft}>
                      <img src="/images/coin/ANML.png" alt="" />
                      <span>ANML</span>
                    </div>
                    <span className={styles.swapAmt}>10.00</span>
                  </div>

                  <div className={styles.swapBox}>
                    <div className={styles.swapLeft}>
                      <img src="/images/coin/ERTH.png" alt="" />
                      <span>ERTH</span>
                    </div>
                    <span className={styles.swapAmt}>Shielded Note</span>
                  </div>

                  <div className={styles.actionRow} style={{ gridTemplateColumns: "1fr" }}>
                    <span className={styles.mockBtnPrimary}>Prove &amp; Swap Privately</span>
                  </div>
                </div>

                <div className={styles.listCard}>
                  <div className={styles.listHeader}>Shielded AMM Properties</div>
                  <div className={styles.listRow}>
                    <div className={styles.listRowLeft}>
                      <span className={styles.listTitle}>No account address</span>
                      <span className={styles.listSub}>Unsigned private bundle proven on phone</span>
                    </div>
                    <span className={styles.listRight}>ZK</span>
                  </div>
                </div>
              </>
            )}

            {tab === "govern" && (
              <>
                <div className={styles.heroCard}>
                  <div className={styles.heroLabel}>
                    <span>Caretaker &amp; Assembly</span>
                    <span className={styles.shieldTag}>1 Human = 1 Vote</span>
                  </div>
                  <div className={styles.balanceRow}>
                    <span className={styles.balanceNum} style={{ fontSize: 21 }}>
                      Anonymous Split
                    </span>
                  </div>
                  <div className={styles.subBalance}>
                    <span>Re-aim your 1 ERTH/s commons stream anytime</span>
                  </div>
                </div>

                <div className={styles.listCard}>
                  <div className={styles.listHeader}>Your Caretaker Allocation</div>
                  <div className={styles.splitRow}>
                    <div className={styles.splitTop}>
                      <span>Open Climate Commons</span>
                      <span>{caretakerSplit}%</span>
                    </div>
                    <div className={styles.splitTrack}>
                      <div className={styles.splitFill} style={{ width: `${caretakerSplit}%` }} />
                    </div>
                  </div>
                  <div className={styles.splitRow}>
                    <div className={styles.splitTop}>
                      <span>Public Goods Grants</span>
                      <span>{100 - caretakerSplit}%</span>
                    </div>
                    <div className={styles.splitTrack}>
                      <div className={styles.splitFill} style={{ width: `${100 - caretakerSplit}%` }} />
                    </div>
                  </div>
                  <div className={styles.sliderWrap}>
                    <span className={styles.sliderLabel}>Drag to preview continuous re-aiming</span>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      step={5}
                      value={caretakerSplit}
                      onChange={(e) => setCaretakerSplit(Number(e.target.value))}
                      className={styles.slider}
                      aria-label="Preview Caretaker allocation split"
                    />
                  </div>
                </div>
              </>
            )}

            <div className={styles.proofNote}>
              <LockIcon size={11} />
              <span>Unsigned private tx · Proven locally on device</span>
            </div>
          </div>

          <div className={styles.tabBar} role="tablist" aria-label="Earth Wallet screens">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`${styles.tabBtn} ${tab === t.id ? styles.tabBtnActive : ""}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className={styles.homeBarWrap}>
            <div className={styles.homeBar} />
          </div>
        </div>
      </div>
      <div className={styles.hint}>Try clicking “Claim” or switching wallet tabs above</div>
    </div>
  );
}
