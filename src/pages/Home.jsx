import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PhoneShowcase from "../components/PhoneShowcase";
import { CopyButton } from "../components/ExplorerBits";
import {
  AndroidIcon,
  AppleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  EyeIcon,
  LockIcon,
  PhoneIcon,
  TerminalIcon,
} from "../components/Icons";
import * as allocation from "../chain/allocation";
import * as bank from "../chain/bank";
import * as explorer from "../chain/explorer";
import * as personhood from "../chain/personhood";
import * as shielded from "../chain/shielded";
import * as staking from "../chain/staking";
import {
  APP_STORE_URL,
  DOCS_URL,
  EARTH_CHAIN_ID,
  GITHUB_URL,
  PLAY_STORE_URL,
  RELEASES_URL,
  UANML,
  UERTH,
} from "../chain/config";
import { formatAmount } from "../utils/formatUtils";
import styles from "./Home.module.css";

const LENS_SCENARIOS = {
  claim: {
    label: "Daily ANML Claim",
    phone: [
      { k: "Passport details", v: "Never sent · stays on phone", bright: true },
      { k: "Identity secret", v: "Local keystore (encrypted)" },
      { k: "Minted note", v: "+1.000000 ANML (shielded)", bright: true },
      { k: "Transaction signer", v: "Unsigned · Noir ZK proof ✓" },
    ],
    chain: [
      { k: "Owner identity", v: "Hidden (ZK membership)", redacted: true },
      { k: "Wallet address", v: "None (unsigned tx)", redacted: true },
      { k: "Day nullifier", v: "0x8c3a…f19e (dedup only)" },
      { k: "Sealed note ciphertext", v: "177 bytes · v2 amount-blind" },
    ],
  },
  stake: {
    label: "Private Staking",
    phone: [
      { k: "Stake note value", v: "850.00 ERTH → derth note", bright: true },
      { k: "Your validator", v: "Known only to your wallet" },
      { k: "Compounding yield", v: "Tracks epoch exchange rate", bright: true },
      { k: "Unbonding payout", v: "Returns to fresh shielded note" },
    ],
    chain: [
      { k: "Delegator identity", v: "Hidden (stake tree proof)", redacted: true },
      { k: "Individual stake size", v: "Encrypted inside note", redacted: true },
      { k: "Validator total backing", v: "Public aggregate in book" },
      { k: "Epoch derth rate", v: "Public & auditable by anyone" },
    ],
  },
  vote: {
    label: "Human Assembly Vote",
    phone: [
      { k: "Human eligibility", v: "Proven via identity tree root", bright: true },
      { k: "Your ballot choice", v: "Yes on Proposal #1" },
      { k: "Double-vote guard", v: "Ballot-scoped nullifier" },
      { k: "Link to passport", v: "Cryptographically unlinked", bright: true },
    ],
    chain: [
      { k: "Voter identity", v: "Hidden (anonymous proof)", redacted: true },
      { k: "Wallet balance / stake", v: "Not exposed or required", redacted: true },
      { k: "Assembly tally", v: "Public live count (+1 Yes)" },
      { k: "Approval threshold", v: "2/3 human votes (constant)" },
    ],
  },
};

const PEER_CMD = "earthd status --node https://rpc.erth.network:443";

export default function Home() {
  const [lens, setLens] = useState("claim");
  const [live, setLive] = useState({
    height: null,
    humans: null,
    caretakerVoters: null,
    notes: null,
    bonded: null,
    anmlSupply: null,
    gwWeight: null,
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      explorer.latestBlock().catch(() => null),
      personhood.registrationCount().catch(() => null),
      personhood.caretakerVoterCount().catch(() => null),
      shielded.tree().catch(() => null),
      staking.totalBonded().catch(() => null),
      bank.supplyOrNull(UANML).catch(() => null),
      allocation.streamView(allocation.STREAM_GROUNDWORKS).catch(() => null),
    ]).then(([block, humans, caretakerVoters, tree, bonded, anmlSupply, gw]) => {
      if (cancelled) return;
      setLive({
        height: block?.height ?? null,
        humans,
        caretakerVoters,
        notes: tree?.size ?? null,
        bonded,
        anmlSupply,
        gwWeight: gw?.totalWeight ?? null,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeLens = LENS_SCENARIOS[lens];

  return (
    <div>
      {/* Hero */}
      <section className={styles.hero}>
        {/* Etched cartographic meridian lines — subtle Earth geometry */}
        <svg className={styles.meridianBackdrop} viewBox="0 0 800 800" fill="none" aria-hidden="true">
          <circle cx="440" cy="390" r="320" stroke="rgba(11,22,16,0.065)" strokeWidth="1" />
          <circle cx="440" cy="390" r="245" stroke="rgba(0,130,45,0.08)" strokeWidth="1" strokeDasharray="4 6" />
          <ellipse cx="440" cy="390" rx="165" ry="320" stroke="rgba(11,22,16,0.055)" strokeWidth="1" />
          <ellipse cx="440" cy="390" rx="260" ry="320" stroke="rgba(11,22,16,0.045)" strokeWidth="1" />
          <ellipse cx="440" cy="390" rx="320" ry="125" stroke="rgba(11,22,16,0.055)" strokeWidth="1" />
          <ellipse cx="440" cy="390" rx="320" ry="225" stroke="rgba(11,22,16,0.04)" strokeWidth="1" />
          <line x1="120" y1="390" x2="760" y2="390" stroke="rgba(0,130,45,0.09)" strokeWidth="1" />
          <line x1="440" y1="70" x2="440" y2="710" stroke="rgba(11,22,16,0.055)" strokeWidth="1" />
        </svg>

        <div className={`container ${styles.heroGrid}`}>
          <div className="rise-in">
            <div className={styles.statusPill}>
              <span className="live-dot" />
              <span>{EARTH_CHAIN_ID} mainnet</span>
              <span className={styles.statusSep}>·</span>
              {live.height ? (
                <span className="mono tabular">Block #{live.height.toLocaleString()}</span>
              ) : (
                <span>Sovereign Cosmos L1</span>
              )}
            </div>

            <h1 className={styles.heroTitle}>
              People are private.{" "}
              <span className={styles.heroAccent}>Power and public money</span>{" "}
              <span className={styles.heroMuted}>are public.</span>
            </h1>

            <p className={styles.heroLead}>
              Earth is a sovereign proof-of-personhood blockchain. Verify your ePassport on your phone in zero knowledge, keep balances and votes shielded, and audit every public fund live.
            </p>

            <div className={styles.heroActions}>
              <a href="#get-app" className="btn btn-primary btn-lg">
                <PhoneIcon size={17} />
                Get Earth Wallet
              </a>
              <Link to="/network" className="btn btn-secondary btn-lg">
                Explore live network
                <ArrowRightIcon size={16} />
              </Link>
            </div>

            <div className={styles.heroChecks}>
              <span className={styles.heroCheck}>
                <CheckIcon size={15} className={styles.heroCheckIcon} />
                On-device Noir ZK proofs
              </span>
              <span className={styles.heroCheck}>
                <CheckIcon size={15} className={styles.heroCheckIcon} />
                No KYC servers
              </span>
              <span className={styles.heroCheck}>
                <CheckIcon size={15} className={styles.heroCheckIcon} />
                Zero-tracking read-only web
              </span>
            </div>
          </div>

          <PhoneShowcase />
        </div>
      </section>

      {/* Live Telemetry Strip */}
      <section className={styles.pulseSection} aria-label="Live chain metrics">
        <div className="container">
          <div className={styles.pulseGrid}>
            <Link to="/explorer/registrations" className={styles.pulseCell}>
              <span className={styles.pulseLabel}>Registered Humans</span>
              <span className={styles.pulseValue}>
                {live.humans !== null ? live.humans.toLocaleString() : "—"}
              </span>
              <span className={styles.pulseSub}>
                Global map <ArrowRightIcon size={13} />
              </span>
            </Link>

            <Link to="/explorer/shielded" className={styles.pulseCell}>
              <span className={styles.pulseLabel}>Shielded Notes</span>
              <span className={styles.pulseValue}>
                {live.notes !== null ? live.notes.toLocaleString() : "—"}
              </span>
              <span className={styles.pulseSub}>
                Pool turnstiles <ArrowRightIcon size={13} />
              </span>
            </Link>

            <Link to="/network" className={styles.pulseCell}>
              <span className={styles.pulseLabel}>Permanent Emission</span>
              <span className={styles.pulseValue}>4 ERTH/s</span>
              <span className={styles.pulseSub}>
                1 · 1 · 1 · 1 constant <ArrowRightIcon size={13} />
              </span>
            </Link>

            <Link to="/stake-erth" className={styles.pulseCell}>
              <span className={styles.pulseLabel}>Bonded Stake</span>
              <span className={styles.pulseValue}>
                {live.bonded !== null ? formatAmount(live.bonded, UERTH) : "—"}
              </span>
              <span className={styles.pulseSub}>
                ERTH staked <ArrowRightIcon size={13} />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Architectural 2x2 Four Pillars Blueprint */}
      <section className={styles.section}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <span className="eyebrow">The Four Pillars · Compile-Time Constitutional Split</span>
            <h2 className={styles.sectionTitle}>
              Four quadrants. Funded equally. None can defund another.
            </h2>
            <p className={styles.sectionLead}>
              Institutions fail when one quadrant starves the others. Earth crosses <strong>who decides</strong> (capital vs. persons) with <strong>who owns the claim</strong> (individual vs. collective) and locks every quadrant at <strong>1 ERTH/sec</strong>.
            </p>
          </div>

          <div className={styles.blueprintFrame}>
            <div className={styles.axisTopBar}>
              <div className={styles.axisCorner}>Axes</div>
              <div className={styles.axisColLabel}>
                <span>Individual Claim</span>
                <span className={styles.axisColHint}>Paid by rule · no vote needed</span>
              </div>
              <div className={styles.axisColLabel}>
                <span>Collective Claim</span>
                <span className={styles.axisColHint}>Steered continuously by voters</span>
              </div>
            </div>

            <div className={styles.blueprintBody}>
              {/* Central 4 ERTH/s medallion */}
              <div className={styles.centerHub} aria-hidden="true">
                <span className={styles.centerHubNum}>4</span>
                <span className={styles.centerHubUnit}>ERTH / s</span>
              </div>

              {/* Row 1: Capital decides */}
              <div className={styles.axisRowRail}>
                <span className={styles.axisRowText}>Capital Decides</span>
              </div>

              <Link to="/stake-erth" className={styles.quadrant}>
                <div className={styles.quadTop}>
                  <span className={styles.quadRate}>1 ERTH / sec</span>
                  <span className={styles.quadLiveStat}>
                    {live.bonded ? `${formatAmount(live.bonded, UERTH)} ERTH bonded` : "Base staking"}
                  </span>
                </div>
                <h3 className={styles.quadTitle}>Investor</h3>
                <p className={styles.quadDesc}>
                  Staking rewards accrue automatically to bonded ERTH and compound every epoch into shielded stake notes (<span className="mono">derth</span>), without revealing who holds them.
                </p>
                <span className={styles.quadLink}>
                  Inspect validators &amp; rates <ArrowRightIcon size={14} />
                </span>
              </Link>

              <Link to="/groundworks-fund" className={`${styles.quadrant} ${styles.quadrantRight}`}>
                <div className={styles.quadTop}>
                  <span className={styles.quadRate}>1 ERTH / sec</span>
                  <span className={styles.quadLiveStat}>
                    {live.gwWeight ? `${formatAmount(live.gwWeight, UERTH)} ERTH voting` : "Stake-weighted"}
                  </span>
                </div>
                <h3 className={styles.quadTitle}>Groundworks</h3>
                <p className={styles.quadDesc}>
                  Bonded stake continuously directs a shared infrastructure &amp; liquidity budget—while the human Assembly retains the sole power to remove a captured option.
                </p>
                <span className={styles.quadLink}>
                  Inspect Groundworks slate <ArrowRightIcon size={14} />
                </span>
              </Link>

              {/* Row 2: Persons decide */}
              <div className={`${styles.axisRowRail} ${styles.axisRowRailLast}`}>
                <span className={`${styles.axisRowText} ${styles.axisRowPersons}`}>Persons Decide</span>
              </div>

              <Link to="/anml" className={`${styles.quadrant} ${styles.quadrantBottom}`}>
                <div className={styles.quadTop}>
                  <span className={styles.quadRate}>1 ERTH / sec</span>
                  <span className={styles.quadLiveStat}>
                    {live.anmlSupply ? `${formatAmount(live.anmlSupply, UANML)} ANML supply` : "1 ANML / day"}
                  </span>
                </div>
                <h3 className={styles.quadTitle}>Individual</h3>
                <p className={styles.quadDesc}>
                  Every verified human can mint 1 shielded ANML per day. This stream continuously buys ANML on the built-in AMM and burns it, backing universal daily issuance.
                </p>
                <span className={styles.quadLink}>
                  Inspect ANML &amp; buyback <ArrowRightIcon size={14} />
                </span>
              </Link>

              <Link to="/caretaker-fund" className={`${styles.quadrant} ${styles.quadrantRight} ${styles.quadrantBottom}`}>
                <div className={styles.quadTop}>
                  <span className={styles.quadRate}>1 ERTH / sec</span>
                  <span className={styles.quadLiveStat}>
                    {live.caretakerVoters != null ? `${live.caretakerVoters.toLocaleString()} active splits` : "1 human = 1 vote"}
                  </span>
                </div>
                <h3 className={styles.quadTitle}>Caretaker</h3>
                <p className={styles.quadDesc}>
                  One verified human, one anonymous vote over a continuous commons. Buying ERTH gains zero Caretaker weight, and capital governance cannot reset this slate.
                </p>
                <span className={styles.quadLink}>
                  Inspect Caretaker slate <ArrowRightIcon size={14} />
                </span>
              </Link>
            </div>

            <div className={styles.blueprintFooter}>
              <span>
                <strong>No parameter controls the split.</strong> Changing emission requires shipping a new binary and passing both stake and human Assembly governance.
              </span>
              <Link to="/governance" className="inline-link">
                View bicameral governance →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step On-Device Proof-of-Personhood */}
      <section className={styles.sectionAlt}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <span className="eyebrow">On-Device Proof of Personhood</span>
            <h2 className={styles.sectionTitle}>
              Your passport already has a cryptographic signature. Prove it locally.
            </h2>
            <p className={styles.sectionLead}>
              No biometric orbs, no selfie uploads, no identity vendors. Earth Wallet reads your ePassport chip over NFC and proves it right on your phone.
            </p>
          </div>

          <div className={styles.stepsGrid}>
            <div className={styles.stepCard}>
              <div className={styles.stepVisual} aria-hidden="true">
                <span className={styles.stepBadge}>01</span>
                <svg width="160" height="72" viewBox="0 0 160 72" fill="none">
                  <rect x="26" y="14" width="44" height="44" rx="7" stroke="#0b1610" strokeWidth="1.6" fill="#f8f8f5" />
                  <circle cx="48" cy="31" r="8" stroke="#00822d" strokeWidth="1.5" />
                  <line x1="38" y1="47" x2="58" y2="47" stroke="#62746a" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M84 26c6 5 6 15 0 20" stroke="#00822d" strokeWidth="1.7" strokeLinecap="round" />
                  <path d="M92 20c10 9 10 23 0 32" stroke="#00822d" strokeWidth="1.5" strokeOpacity="0.55" strokeLinecap="round" />
                  <rect x="108" y="12" width="28" height="48" rx="6" stroke="#0b1610" strokeWidth="1.6" fill="#ffffff" />
                  <line x1="118" y1="53" x2="126" y2="53" stroke="#00822d" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>
              <h3 className={styles.stepTitle}>Scan &amp; tap your passport</h3>
              <p className={styles.stepBody}>
                Scan the MRZ line and hold your phone against your passport&rsquo;s NFC chip. Your name, photo, date of birth, and document number never leave your device.
              </p>
            </div>

            <div className={styles.stepCard}>
              <div className={styles.stepVisual} aria-hidden="true">
                <span className={styles.stepBadge}>02</span>
                <svg width="170" height="72" viewBox="0 0 170 72" fill="none">
                  <rect x="24" y="20" width="32" height="32" rx="7" stroke="#62746a" strokeWidth="1.4" strokeDasharray="3 3" />
                  <line x1="56" y1="36" x2="72" y2="36" stroke="#00822d" strokeWidth="1.5" />
                  <rect x="72" y="16" width="40" height="40" rx="10" fill="#e4fbea" stroke="#00822d" strokeWidth="1.7" />
                  <path d="M85 36.5 90 41.5 100 31" stroke="#00822d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="112" y1="36" x2="128" y2="36" stroke="#00822d" strokeWidth="1.5" />
                  <rect x="128" y="22" width="22" height="28" rx="5" stroke="#0b1610" strokeWidth="1.5" fill="#ffffff" />
                  <line x1="133" y1="31" x2="145" y2="31" stroke="#0b1610" strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="133" y1="37" x2="142" y2="37" stroke="#62746a" strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="133" y1="43" x2="145" y2="43" stroke="#62746a" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
              <h3 className={styles.stepTitle}>Prove locally in zero knowledge</h3>
              <p className={styles.stepBody}>
                Earth Wallet runs a Noir zero-knowledge prover on your phone, verifying your passport against national CSCA trust anchors without exposing personal data.
              </p>
            </div>

            <div className={styles.stepCard}>
              <div className={styles.stepVisual} aria-hidden="true">
                <span className={styles.stepBadge}>03</span>
                <svg width="160" height="72" viewBox="0 0 160 72" fill="none">
                  <circle cx="52" cy="36" r="19" fill="#e4fbea" stroke="#00822d" strokeWidth="1.6" />
                  <text x="52" y="41" textAnchor="middle" fill="#00822d" fontSize="14" fontWeight="700" fontFamily="monospace">+1</text>
                  <path d="M78 36h18" stroke="#62746a" strokeWidth="1.5" strokeDasharray="3 3" />
                  <rect x="102" y="18" width="38" height="36" rx="9" fill="#08120d" />
                  <path d="M121 28a4 4 0 0 0-4 4v2h8v-2a4 4 0 0 0-4-4Z" stroke="#22d170" strokeWidth="1.5" />
                  <rect x="114" y="34" width="14" height="10" rx="2.5" stroke="#22d170" strokeWidth="1.5" />
                </svg>
              </div>
              <h3 className={styles.stepTitle}>Claim, stake &amp; govern privately</h3>
              <p className={styles.stepBody}>
                New registrations receive a shielded gas note automatically. From there, claim 1 ANML daily, stake privately, claim a @handle, and vote anonymously.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Privacy Lens: Phone View vs Public Chain View */}
      <section className={styles.section}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <span className="eyebrow">Interactive Privacy Boundary</span>
            <h2 className={styles.sectionTitle}>
              See what stays on your phone vs. what the public chain sees.
            </h2>
            <p className={styles.sectionLead}>
              Toggle a real Earth action below to compare your local decrypted wallet state against the public ledger record anyone can inspect on this site.
            </p>
          </div>

          <div className={styles.lensTabs} role="tablist" aria-label="Privacy boundary examples">
            {Object.entries(LENS_SCENARIOS).map(([key, sc]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={lens === key}
                className={`${styles.lensTab} ${lens === key ? styles.lensTabActive : ""}`}
                onClick={() => setLens(key)}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <div className={styles.lensGrid}>
            <div className={styles.lensCardDark}>
              <div className={styles.lensHeadDark}>
                <span className={styles.lensHeadTitle}>
                  <LockIcon size={17} />
                  Your Phone (Earth Wallet)
                </span>
                <span className={styles.lensTagDark}>DECRYPTED LOCALLY</span>
              </div>
              <div className={styles.lensRows}>
                {activeLens.phone.map((r) => (
                  <div key={r.k} className={styles.lensRowDark}>
                    <span className={styles.lensKeyDark}>{r.k}</span>
                    <span className={r.bright ? styles.lensValBright : styles.lensValDark}>
                      {r.v}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.lensCardLight}>
              <div className={styles.lensHeadLight}>
                <span className={styles.lensHeadTitle}>
                  <EyeIcon size={17} />
                  Public Chain ({EARTH_CHAIN_ID})
                </span>
                <span className={styles.lensTagLight}>AUDITABLE BY ANYONE</span>
              </div>
              <div className={styles.lensRows}>
                {activeLens.chain.map((r) => (
                  <div key={r.k} className={styles.lensRowLight}>
                    <span className={styles.lensKeyLight}>{r.k}</span>
                    <span className={r.redacted ? styles.lensValRedacted : styles.lensValLight}>
                      {r.v}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.privacyFootnote}>
            <span>Want the complete threat model—including what registration publishes and network metadata?</span>
            <Link to="/privacy-policy" className="inline-link">
              Read the plain-English privacy policy →
            </Link>
          </div>
        </div>
      </section>

      {/* Alpine Obsidian Get-App Monolith */}
      <section id="get-app" className={styles.downloadSection}>
        <div className="container">
          <div className={styles.downloadCard}>
            <svg className={styles.downloadRings} viewBox="0 0 500 500" fill="none" aria-hidden="true">
              <circle cx="280" cy="220" r="210" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <circle cx="280" cy="220" r="150" stroke="rgba(34,209,112,0.3)" strokeWidth="1" strokeDasharray="4 6" />
              <circle cx="280" cy="220" r="90" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            </svg>

            <div className={styles.downloadInner}>
              <div className={styles.downloadTop}>
                <span className={styles.downloadEyebrow}>
                  <PhoneIcon size={14} />
                  Earth Wallet Mobile App
                </span>
                <h2 className={styles.downloadTitle}>
                  Your keys. Your passport. Your phone.
                </h2>
                <p className={styles.downloadLead}>
                  Because every private transaction and passport proof is generated on device, Earth Wallet runs natively on Android and iOS. Use Earth&rsquo;s no-logs node—or connect directly to your own.
                </p>
              </div>

              <div className={styles.platformGrid}>
                <div className={styles.platformCard}>
                  <div className={styles.platformHead}>
                    <div className={styles.platformName}>
                      <AndroidIcon size={22} />
                      <span>Android</span>
                    </div>
                    <span className={styles.platformTag}>Native Kotlin</span>
                  </div>
                  <p className={styles.platformDesc}>
                    NFC ePassport reader, on-device Barretenberg Noir prover, shielded ERTH &amp; ANML wallet, private staking, shielded swaps, and anonymous voting.
                  </p>
                  <div className={styles.platformActions}>
                    <a
                      href={PLAY_STORE_URL || `${DOCS_URL}/using-the-app`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-light"
                    >
                      {PLAY_STORE_URL ? "Get on Google Play" : "Android Install Guide"}
                      <ArrowUpRightIcon size={15} />
                    </a>
                    <a
                      href={`${DOCS_URL}/registering`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-light"
                    >
                      Registration guide
                    </a>
                  </div>
                </div>

                <div className={styles.platformCard}>
                  <div className={styles.platformHead}>
                    <div className={styles.platformName}>
                      <AppleIcon size={22} />
                      <span>iOS</span>
                    </div>
                    <span className={styles.platformTag}>Native Swift</span>
                  </div>
                  <p className={styles.platformDesc}>
                    Full privacy-core parity with Android—on-device NFC passport verification, local proving, private staking, handles, and custom node support.
                  </p>
                  <div className={styles.platformActions}>
                    <a
                      href={APP_STORE_URL || `${DOCS_URL}/using-the-app`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-light"
                    >
                      {APP_STORE_URL ? "Download on App Store" : "iOS Setup Guide"}
                      <ArrowUpRightIcon size={15} />
                    </a>
                    <a
                      href={`${DOCS_URL}/privacy`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-light"
                    >
                      Privacy architecture
                    </a>
                  </div>
                </div>
              </div>

              <div className={styles.devStrip}>
                <div className={styles.devLeft}>
                  <div className={styles.devIcon}>
                    <TerminalIcon size={20} />
                  </div>
                  <div>
                    <div className={styles.devTitle}>Run a validator or your own wallet node</div>
                    <div className={styles.devSub}>
                      Open-source Cosmos SDK chain. Verify the chain yourself or join {EARTH_CHAIN_ID}.
                    </div>
                  </div>
                </div>
                <div className={styles.devLinks}>
                  <a
                    href={`${DOCS_URL}/run-a-node/join`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline-light btn-sm"
                  >
                    Join {EARTH_CHAIN_ID} <ArrowUpRightIcon size={14} />
                  </a>
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline-light btn-sm"
                  >
                    earthd releases <ArrowUpRightIcon size={14} />
                  </a>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline-light btn-sm"
                  >
                    GitHub <ArrowUpRightIcon size={14} />
                  </a>
                </div>
              </div>

              <div className={styles.cmdBar}>
                <span style={{ overflowX: "auto" }}>
                  <span className={styles.cmdPrompt}>$</span>
                  {PEER_CMD}
                </span>
                <CopyButton value={PEER_CMD} label="Copy" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
