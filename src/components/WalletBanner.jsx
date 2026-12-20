import React from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon, PhoneIcon } from "./Icons";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./WalletBanner.module.css";

export default function WalletBanner({
  title = "Connect Earth Wallet to act on-chain",
  description = "Send shielded assets, execute private swaps, claim ANML, and vote directly from your browser with local zero-knowledge proofs.",
  actionLabel = "Connect Wallet",
  alwaysShow = false,
}) {
  const { installed, connected, connecting, connect } = useEarthWallet();

  if (connected && !alwaysShow) return null;

  return (
    <aside className={styles.banner}>
      <div className={styles.iconWrap}>
        <PhoneIcon size={20} />
      </div>
      <div className={styles.copy}>
        <div className={styles.title}>{title}</div>
        <p className={styles.desc}>{description}</p>
      </div>
      {installed ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={connecting}
          onClick={() => void connect()}
        >
          {connecting ? "Connecting…" : actionLabel} <ArrowRightIcon size={14} />
        </button>
      ) : (
        <Link to="/wallet" className="btn btn-primary btn-sm">
          Open Web Wallet <ArrowRightIcon size={14} />
        </Link>
      )}
    </aside>
  );
}
