import React from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon, PhoneIcon } from "./Icons";
import styles from "./WalletBanner.module.css";

export default function WalletBanner({
  title = "Private actions live in Earth Wallet",
  description = "Registration, daily ANML claims, private staking, shielded swaps, and votes are proven locally on your phone.",
  actionLabel = "Get Earth Wallet",
}) {
  return (
    <aside className={styles.banner}>
      <div className={styles.iconWrap}>
        <PhoneIcon size={20} />
      </div>
      <div className={styles.copy}>
        <div className={styles.title}>{title}</div>
        <p className={styles.desc}>{description}</p>
      </div>
      <Link to="/#get-app" className="btn btn-primary btn-sm">
        {actionLabel} <ArrowRightIcon size={14} />
      </Link>
    </aside>
  );
}
