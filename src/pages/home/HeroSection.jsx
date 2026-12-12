import React from "react";
import { Link } from "react-router-dom";
import PhoneShowcase from "../../components/PhoneShowcase";
import { ArrowRightIcon } from "../../components/Icons";
import { EARTH_CHAIN_ID } from "../../chain/config";
import { formatApr } from "../../utils/format";
import styles from "../Home.module.css";

export default function HeroSection({ net }) {
  return (
    <section className={styles.hero}>
      <div className={`container ${styles.heroGrid}`}>
        <div className={`${styles.heroCopy} rise-in`}>
          <div className={styles.liveChip}>
            <span className="live-dot" />
            <span>{EARTH_CHAIN_ID}</span>
            {net.height && (
              <>
                <span className={styles.dotSep}>·</span>
                <span className="mono tabular">
                  Block #{net.height.toLocaleString()}
                </span>
              </>
            )}
          </div>

          <h1 className={styles.heroTitle}>
            Money for humans.
            <br />
            <span className={styles.heroMuted}>Private by default.</span>
          </h1>

          <p className={styles.heroLead}>
            Claim free daily ANML with an on-device passport proof, earn
            auto-compounding staking &amp; pool yield, and steer public
            emissions — all in Earth Wallet.
          </p>

          <div className={styles.heroCtas}>
            <a href="#get-app" className="btn btn-primary btn-lg">
              Get Earth Wallet
            </a>
            <Link to="/earn" className="btn btn-dark btn-lg">
              Explore Earn
              <ArrowRightIcon size={16} />
            </Link>
          </div>

          <div className={styles.pulseRow}>
            <Link to="/earn" className={styles.pulseItem}>
              <span className={`${styles.pulseVal} ${styles.pulseGreen} tabular`}>
                {net.stakingApr != null ? `${formatApr(net.stakingApr)} APR` : "—"}
              </span>
              <span className={styles.pulseLabel}>Private staking</span>
            </Link>
            <Link to="/earn?tab=liquidity" className={styles.pulseItem}>
              <span className={`${styles.pulseVal} tabular`}>
                {net.bestPoolApr != null ? `${formatApr(net.bestPoolApr)} APR` : "—"}
              </span>
              <span className={styles.pulseLabel}>ERTH / ANML pool</span>
            </Link>
            <Link to="/explorer/registrations" className={styles.pulseItem}>
              <span className={`${styles.pulseVal} tabular`}>
                {net.humans != null ? net.humans.toLocaleString() : "—"}
              </span>
              <span className={styles.pulseLabel}>Verified humans</span>
            </Link>
          </div>
        </div>

        <div className={styles.heroPhone}>
          <PhoneShowcase />
        </div>
      </div>
    </section>
  );
}
