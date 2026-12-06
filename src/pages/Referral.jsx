import React from "react";
import { Link, useParams } from "react-router-dom";
import { validHandle } from "../chain/handles";
import { CopyButton } from "../components/ExplorerBits";
import { ArrowRightIcon, PhoneIcon } from "../components/Icons";
import styles from "./Pages.module.css";

// erth.network/ref/<handle> opens Earth Wallet directly when installed (App
// Links / universal links). No network lookup is made here, so opening a link
// tells no server which handle it carries.
export default function Referral() {
  const { handle = "" } = useParams();
  const ok = validHandle(handle);

  return (
    <div className="page-wrap">
      <div className={styles.proseCard}>
        <span className="eyebrow">Earth Wallet Invite</span>
        <h1 style={{ marginTop: 8 }}>Join Earth Network</h1>

        {ok ? (
          <>
            <p style={{ marginTop: 14 }}>
              You were invited by <strong>@{handle}</strong>. Install Earth Wallet on your phone, verify your passport locally, and enter <strong>@{handle}</strong> under &ldquo;Referred by&rdquo; when registering.
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 12,
                padding: "16px 20px",
                borderRadius: "var(--radius-md)",
                background: "var(--sprout-tint)",
                border: "1px solid var(--sprout-tint-border)",
                margin: "20px 0",
              }}
            >
              <span className="mono" style={{ fontSize: 18, fontWeight: 650, color: "var(--sprout)" }}>
                @{handle}
              </span>
              <CopyButton value={handle} label="Copy handle" />
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
              <Link to="/#get-app" className="btn btn-primary">
                <PhoneIcon size={16} />
                Get Earth Wallet
              </Link>
              <Link to="/" className="btn btn-secondary">
                Learn how Earth works <ArrowRightIcon size={15} />
              </Link>
            </div>

            <hr />
            <p style={{ fontSize: 13.5 }}>
              <strong>Privacy note:</strong> A referrer handle is public. If you enter one, it is recorded permanently on the chain alongside your registration&rsquo;s issuing country, signing certificate, and timestamp (see the{" "}
              <Link to="/privacy-policy" className="inline-link">privacy policy</Link>). Leaving &ldquo;Referred by&rdquo; empty is completely fine.
            </p>
          </>
        ) : (
          <>
            <p style={{ marginTop: 14 }}>
              This referral link is not a valid Earth handle. Install Earth Wallet and ask the person who invited you for their handle.
            </p>
            <div style={{ marginTop: 20 }}>
              <Link to="/#get-app" className="btn btn-primary">
                <PhoneIcon size={16} />
                Get Earth Wallet
              </Link>
            </div>
          </>
        )}

        <p style={{ fontSize: 13.5, color: "var(--ink-muted)", marginTop: 16 }}>
          Already have Earth Wallet installed? Open this link on your phone and it will launch directly inside the app.
        </p>
      </div>
    </div>
  );
}
