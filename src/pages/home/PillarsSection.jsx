import React from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon } from "../../components/Icons";
import { formatApr, formatCompactReserve } from "../../utils/format";
import styles from "../Home.module.css";

export default function PillarsSection({ net }) {
  const caretakerActive = (net.caretaker?.options ?? []).filter((o) => !o.removed).length;
  const groundworksActive = (net.groundworks?.options ?? []).filter((o) => !o.removed).length;

  return (
    <section className={styles.section}>
      <div className="container">
        <div className={styles.sectionHead}>
          <div className={styles.sectionHeadLeft}>
            <h2 className={styles.sectionTitle}>Four equal pillars.</h2>
            <p className={styles.sectionLead}>
              Every second, new ERTH splits equally four ways — hard-coded into the protocol, inspectable live.
            </p>
          </div>
          <Link to="/govern" className="btn btn-secondary btn-sm">
            View live allocations <ArrowRightIcon size={14} />
          </Link>
        </div>

        <div className={styles.pillarGrid}>
          <Link to="/anml" className={styles.pillarCard}>
            <div className={styles.pillarTop}>
              <span className={styles.pillarPct}>25%</span>
              <span className={styles.pillarBadge}>Free daily claim</span>
            </div>
            <h3 className={styles.pillarName}>People</h3>
            <p className={styles.pillarDesc}>
              Verify your passport locally on your phone and claim free daily ANML as a private shielded note.
            </p>
            <div className={styles.pillarMeta}>
              {net.humans != null
                ? `${net.humans.toLocaleString()} verified ${net.humans === 1 ? "human" : "humans"}`
                : "On-device ZK proof"}
            </div>
          </Link>

          <Link to="/earn" className={styles.pillarCard}>
            <div className={styles.pillarTop}>
              <span className={styles.pillarPct}>25%</span>
              <span className={`${styles.pillarBadge} ${styles.pillarBadgeGreen}`}>
                {net.stakingApr != null ? `Up to ${formatApr(net.stakingApr)} APR` : "Auto-compounding"}
              </span>
            </div>
            <h3 className={styles.pillarName}>Private Staking</h3>
            <p className={styles.pillarDesc}>
              Delegate ERTH privately to secure the chain. Rewards compound automatically into your validator rate.
            </p>
            <div className={styles.pillarMeta}>
              {net.bonded != null
                ? `${formatCompactReserve(net.bonded)} ERTH bonded`
                : "Private derth notes"}
            </div>
          </Link>

          <Link to="/govern?tab=caretaker" className={styles.pillarCard}>
            <div className={styles.pillarTop}>
              <span className={styles.pillarPct}>25%</span>
              <span className={styles.pillarBadge}>1 person · 1 vote</span>
            </div>
            <h3 className={styles.pillarName}>Caretaker Fund</h3>
            <p className={styles.pillarDesc}>
              Directed anonymously by verified humans — every person has equal voice regardless of wealth.
            </p>
            <div className={styles.pillarMeta}>
              {caretakerActive > 0
                ? `${caretakerActive} active ${caretakerActive === 1 ? "recipient" : "recipients"}`
                : "Human-directed stream"}
            </div>
          </Link>

          <Link to="/govern?tab=groundworks" className={styles.pillarCard}>
            <div className={styles.pillarTop}>
              <span className={styles.pillarPct}>25%</span>
              <span className={styles.pillarBadge}>Directed by stake</span>
            </div>
            <h3 className={styles.pillarName}>Groundworks Fund</h3>
            <p className={styles.pillarDesc}>
              Directed by private stakers to fund deep liquidity pools, infrastructure, and ecosystem growth.
            </p>
            <div className={styles.pillarMeta}>
              {groundworksActive > 0
                ? `${groundworksActive} active ${groundworksActive === 1 ? "stream" : "streams"}`
                : "Stake-directed stream"}
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
