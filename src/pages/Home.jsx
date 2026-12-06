import React, { useState } from "react";
import { Link } from "react-router-dom";
import PhoneShowcase from "../components/PhoneShowcase";
import {
  AndroidIcon,
  AppleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  LockIcon,
} from "../components/Icons";
import {
  APP_STORE_URL,
  DOCS_URL,
  EARTH_CHAIN_ID,
  GITHUB_URL,
  PLAY_STORE_URL,
} from "../chain/config";
import {
  formatApr,
  formatCompactReserve,
  useLiveNetwork,
} from "../chain/liveStore";
import styles from "./Home.module.css";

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

export default function Home() {
  const net = useLiveNetwork();
  const [lens, setLens] = useState("claim");
  const activeLens = LENS[lens];

  const primaryPool = net.pools[0] ?? null;
  const primaryPoolApr = primaryPool ? net.poolAprs[primaryPool.id] : null;
  const primarySymbol = primaryPool
    ? primaryPool.tokenDenom.replace(/^u/, "").toUpperCase()
    : "ANML";

  const openProposals = (net.proposals ?? []).filter(
    (p) => p.status === "PROPOSAL_STATUS_VOTING_PERIOD",
  ).length;

  return (
    <div className={styles.page}>
      {/* Hero */}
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

      {/* Four Equal Pillars — echoing the Four-Arc Earth icon */}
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
                {net.caretaker?.options?.length
                  ? `${net.caretaker.options.filter((o) => !o.removed).length} active ${net.caretaker.options.filter((o) => !o.removed).length === 1 ? "recipient" : "recipients"}`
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
                {net.groundworks?.options?.length
                  ? `${net.groundworks.options.filter((o) => !o.removed).length} active ${net.groundworks.options.filter((o) => !o.removed).length === 1 ? "stream" : "streams"}`
                  : "Stake-directed stream"}
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Live Companion Pulse — mirrors Earn & Govern tabs */}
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
                    <img src="/images/erth.png" alt="ERTH" />
                    <img src="/images/anml.png" alt={primarySymbol} />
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

      {/* Privacy & Verifiability — Borderless Cash App inline tabs */}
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
              <div className={styles.lensBadgeDark}>
                What the chain verifies
              </div>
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

      {/* Get Earth Wallet — Obsidian CTA */}
      <section id="get-app" className={styles.ctaSection}>
        <div className="container">
          <div className={styles.ctaCard}>
            <div className={styles.ctaLeft}>
              <img
                src="/images/app-icon.png"
                alt="Earth Wallet"
                className={styles.ctaAppIcon}
              />
              <h2 className={styles.ctaTitle}>Get Earth Wallet.</h2>
              <p className={styles.ctaDesc}>
                Self-custody for iOS and Android. Verify once with your
                passport, claim free ANML every day, and earn privately.
              </p>

              <div className={styles.ctaButtons}>
                {APP_STORE_URL ? (
                  <a
                    href={APP_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-lg"
                  >
                    <AppleIcon size={18} />
                    Download for iOS
                  </a>
                ) : (
                  <a
                    href="https://github.com/zenopie/earth-network-mobile/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-lg"
                  >
                    <AppleIcon size={18} />
                    iOS TestFlight / Releases
                  </a>
                )}

                {PLAY_STORE_URL ? (
                  <a
                    href={PLAY_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-light btn-lg"
                  >
                    <AndroidIcon size={18} />
                    Download for Android
                  </a>
                ) : (
                  <a
                    href="https://github.com/zenopie/earth-network-mobile/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline-light btn-lg"
                  >
                    <AndroidIcon size={18} />
                    Android APK / Releases
                  </a>
                )}
              </div>

              <div className={styles.ctaChecks}>
                <span>
                  <CheckIcon size={15} /> Zero-knowledge proofs on-device
                </span>
                <span>
                  <CheckIcon size={15} /> 100% open-source &amp; self-custodial
                </span>
                <span>
                  <CheckIcon size={15} /> Read-only web explorer
                </span>
              </div>
            </div>

            <div className={styles.ctaRight}>
              <div className={styles.ctaLinksBox}>
                <div className={styles.ctaLinksLabel}>Inspect the network</div>
                <Link to="/explorer" className={styles.ctaQuickLink}>
                  <span>Block &amp; Tx Explorer</span>
                  <ArrowRightIcon size={15} />
                </Link>
                <Link to="/handles" className={styles.ctaQuickLink}>
                  <span>@Handle Directory</span>
                  <ArrowRightIcon size={15} />
                </Link>
                <a
                  href={DOCS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.ctaQuickLink}
                >
                  <span>Protocol Documentation</span>
                  <ArrowUpRightIcon size={15} />
                </a>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.ctaQuickLink}
                >
                  <span>Open-Source Chain</span>
                  <ArrowUpRightIcon size={15} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
