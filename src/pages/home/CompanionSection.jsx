import React from "react";
import { Link } from "react-router-dom";
import { UERTH } from "../../chain/config";
import { logoOf, symbolOf } from "../../chain/tokens";
import { formatApr, formatCompactReserve } from "../../utils/format";
import styles from "../Home.module.css";

export default function CompanionSection({ net }) {
  const primaryPool = net.pools[0] ?? null;
  const primaryPoolApr = primaryPool ? net.poolAprs[primaryPool.id] : null;
  const primarySymbol = primaryPool ? symbolOf(primaryPool.tokenDenom) : "ANML";

  const openProposals = (net.proposals ?? []).filter(
    (p) => p.status === "PROPOSAL_STATUS_VOTING_PERIOD",
  ).length;

  return (
    <section className={styles.section}>
      <div className="container">
        <div className={styles.companionGrid}>
          <div className={styles.companionCard}>
            <div className={styles.companionHead}>
              <div>
                <div className={styles.companionEyebrow}>Earn · Liquidity</div>
                <h3 className={styles.companionTitle}>Live Pools</h3>
              </div>
              <Link to="/earn?tab=liquidity" className="inline-link">
                Open Earn →
              </Link>
            </div>

            {primaryPool ? (
              <Link to="/earn?tab=liquidity" className={styles.poolPreviewRow}>
                <div className="pair-mark">
                  <img src={logoOf(UERTH)} alt="ERTH" />
                  <img src={logoOf(primaryPool.tokenDenom)} alt={primarySymbol} />
                </div>
                <div className={styles.poolPreviewInfo}>
                  <div className={styles.poolPreviewName}>
                    ERTH / {primarySymbol}
                  </div>
                  <div className={styles.poolPreviewSub}>
                    {formatCompactReserve(primaryPool.erthReserve)} ERTH ·{" "}
                    {formatCompactReserve(primaryPool.tokenReserve)} {primarySymbol}
                  </div>
                  {primaryPoolApr && (
                    <div className={styles.poolPreviewTiny}>
                      {formatApr(primaryPoolApr.fee)} fees ·{" "}
                      {formatApr(primaryPoolApr.emission)} emissions
                    </div>
                  )}
                </div>
                <div className={styles.poolPreviewRight}>
                  <span className={styles.poolAprVal}>
                    {primaryPoolApr ? formatApr(primaryPoolApr.total) : "—"}
                  </span>
                  <span className={styles.poolAprLabel}>APR</span>
                </div>
              </Link>
            ) : (
              <div className={styles.placeholderLine}>Reading live pools…</div>
            )}

            <div className={styles.companionFoot}>
              <span>{net.swapFeePercent}% swap fee · half burned, half to LPs</span>
              <Link to="/markets" className="inline-link">
                Swap quote calculator
              </Link>
            </div>
          </div>

          <div className={styles.companionCard}>
            <div className={styles.companionHead}>
              <div>
                <div className={styles.companionEyebrow}>Govern · Public Money</div>
                <h3 className={styles.companionTitle}>Live Governance</h3>
              </div>
              <Link to="/govern" className="inline-link">
                Open Govern →
              </Link>
            </div>

            <div className={styles.govPreviewList}>
              <Link to="/govern?tab=caretaker" className={styles.govPreviewRow}>
                <div>
                  <div className={styles.govPreviewName}>Caretaker Fund</div>
                  <div className={styles.govPreviewSub}>One person, one vote</div>
                </div>
                <span className={styles.govPreviewStatus}>
                  {net.caretakerVoters != null
                    ? `${net.caretakerVoters.toLocaleString()} ${net.caretakerVoters === 1 ? "voter" : "voters"}`
                    : "Live stream"}
                </span>
              </Link>

              <Link to="/govern?tab=groundworks" className={styles.govPreviewRow}>
                <div>
                  <div className={styles.govPreviewName}>Groundworks Fund</div>
                  <div className={styles.govPreviewSub}>Directed by private stake</div>
                </div>
                <span className={styles.govPreviewStatus}>
                  {net.lpOptionShare > 0
                    ? `${Math.round(net.lpOptionShare * 100)}% to LP`
                    : "Live stream"}
                </span>
              </Link>

              <Link to="/govern?tab=proposals" className={styles.govPreviewRow}>
                <div>
                  <div className={styles.govPreviewName}>Chain Proposals</div>
                  <div className={styles.govPreviewSub}>Upgrades &amp; parameters</div>
                </div>
                <span className={styles.govPreviewStatus}>
                  {net.proposalsLoaded
                    ? openProposals > 0
                      ? `${openProposals} open`
                      : `${net.proposals.length} closed`
                    : "—"}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
