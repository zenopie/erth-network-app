import React from "react";
import styles from "./Pages.module.css";

export default function PrivacyPolicy() {
  return (
    <div className="page-wrap">
      <article className={styles.proseCard}>
        <span className="eyebrow">Plain-English Privacy Model</span>
        <h1 style={{ marginTop: 8 }}>Privacy Policy for Earth Wallet and erth.network</h1>
        <p style={{ marginTop: 8, fontSize: 13.5, color: "var(--ink-muted)" }}>
          <strong>Last updated:</strong> December 5, 2026
        </p>

        <p style={{ marginTop: 18 }}>
          Earth Network (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) operates the Earth Wallet mobile &amp; browser applications and the Earth Network website at erth.network (together, the &ldquo;Service&rdquo;). The sections below state plainly which part each applies to.
        </p>

        <p>
          The rule Earth is built on: <strong>people are private; power and public money are public.</strong> What you hold and what you do as a person is meant to stay private. Decisions about shared money (allocations, pools, validators) are public. This policy explains where that line falls—and where it does not hold.
        </p>

        <section>
          <h2>INFORMATION WE COLLECT AND PROCESS (EARTH WALLET)</h2>

          <h3>Camera Permission</h3>
          <ul>
            <li><strong>Purpose:</strong> Earth Wallet uses your device&rsquo;s camera solely to scan the machine-readable zone on your passport for NFC reading.</li>
            <li><strong>Processing:</strong> Camera frames are processed locally on your device and never uploaded.</li>
            <li><strong>Storage:</strong> We do not store, save, or retain camera images or video data.</li>
            <li><strong>Control:</strong> Camera access can be revoked at any time in your device settings.</li>
          </ul>

          <h3>Passport Document Processing</h3>
          <ul>
            <li><strong>On your device:</strong> Earth Wallet reads your passport&rsquo;s NFC chip on your phone and builds a zero-knowledge proof locally. Your name, photo, date of birth, and passport number are never sent to us or to the chain.</li>
            <li><strong>What the proof shows:</strong> Only that a passport signed by a genuine national issuing authority was read.</li>
            <li>
              <strong>What every registration makes public, permanently:</strong> each registration is recorded on the chain and holds:
              <ul>
                <li>the passport&rsquo;s <strong>issuing country</strong></li>
                <li>which <strong>signing certificate</strong> (Document Signer) signed the passport, recorded as a commitment</li>
                <li><strong>when</strong> you registered</li>
                <li>the <strong>referrer handle</strong>, if you entered one under &ldquo;Referred by&rdquo;</li>
                <li>the <strong>passport identifier</strong> (nullifier)</li>
              </ul>
            </li>
            <li><strong>The passport identifier:</strong> to stop one passport from registering twice, each registration publishes a fixed identifier computed from the passport&rsquo;s issuing country, document number, and date of birth. It cannot be reversed, but anyone who already possesses your passport&rsquo;s photo page (such as the issuing state, an airline, hotel, or KYC vendor) can compute the same identifier and see when it registered.</li>
            <li><strong>What the identifier is not linked to:</strong> nothing on the chain links it to your wallet, balances, ANML claims, votes, handle, or stake after registration. Those use anonymous zero-knowledge proofs from a secret kept on your phone.</li>
          </ul>

          <h3>Wallet Data</h3>
          <ul>
            <li><strong>Local Storage:</strong> Your recovery phrase, keys, and private wallet history are encrypted on your device. We never receive your recovery phrase or keys.</li>
            <li><strong>User Control:</strong> You can delete your wallet data at any time. Your recovery phrase is the only backup.</li>
          </ul>

          <h3>What is public on the chain, and what is private</h3>
          <ul>
            <li><strong>Private:</strong> shielded ERTH balances and transfers, all ANML, private staking and stake notes, shielded liquidity, human Assembly votes, who cast each Caretaker split, and who owns each Groundworks position.</li>
            <li><strong>Public:</strong> that a transaction occurred and its fee; transparent account actions; amounts entering or leaving the shielded pool; allocation options and payouts; AMM pool reserves; validators, their stake and votes; the handle directory; and aggregate/per-registration public fields above.</li>
          </ul>

          <h3>Network Communications (Earth Wallet)</h3>
          <ul>
            <li><strong>Our node:</strong> Unless you connect Earth Wallet to your own node (Settings → Network), it communicates with our node at lcd.erth.network and rpc.erth.network.</li>
            <li><strong>Free gas for registration:</strong> For registrations that have no ERTH yet, the app can request a small shielded gas grant from api.erth.network. To enforce one grant per passport per 30 days, the server stores only the passport identifier, day, grant kind, and timestamp for 31 days.</li>
            <li><strong>Our no-logs policy:</strong> Our node, backend, and website do not log client IP addresses or request paths to disk. Rate limits use short-lived in-memory counters only.</li>
            <li><strong>Cloudflare &amp; hosting providers:</strong> Traffic passes through Cloudflare and runs on external hosting infrastructure, which operate under their own privacy policies and could in principle observe network metadata. To avoid trusting any operator, run your own node and use a VPN or Tor, especially during registration.</li>
            <li><strong>Whole-stream sync:</strong> Both the handle directory and encrypted shielded notes are downloaded whole and searched/decrypted locally on your device—no server is told which handle or notes belong to you.</li>
          </ul>
        </section>

        <section>
          <h2>THE WEBSITE (ERTH.NETWORK)</h2>
          <ul>
            <li><strong>Read-only by default, optional local extension:</strong> erth.network works completely read-only without any account or wallet. If you install and explicitly approve the non-custodial Earth Wallet browser extension (<code>window.earth</code>), signing and zero-knowledge proof generation happen strictly inside the extension on your device—erth.network never receives your recovery phrase, spend key, passport, or camera.</li>
            <li><strong>No cookies, no local storage, no tracking:</strong> The site sets no cookies, writes nothing to localStorage, runs zero analytics or ads, and loads zero third-party scripts or external fonts. Every asset is served from erth.network.</li>
            <li><strong>Public chain reads:</strong> The page reads public chain state from lcd.erth.network, rpc.erth.network, and api.erth.network (through Cloudflare). The no-logs policy above applies to them.</li>
            <li><strong>Handles:</strong> The handle directory page downloads the entire directory and filters it inside your browser; no server is told which handle you search for.</li>
          </ul>
        </section>

        <section>
          <h2>CONTACT</h2>
          <p>
            Questions about this policy or Earth&rsquo;s privacy model can be sent to{" "}
            <strong>braydnl@erth.network</strong>.
          </p>
        </section>

        <hr />
        <p style={{ fontSize: 14, color: "var(--ink-muted)", marginBottom: 0 }}>
          <em>People are private; power and public money are public. Anything this policy calls public is public permanently.</em>
        </p>
      </article>
    </div>
  );
}
