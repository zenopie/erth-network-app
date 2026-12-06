import React, { useState } from "react";
import styles from "./PhoneShowcase.module.css";

const SCREENS = [
  {
    id: "wallet",
    label: "Wallet",
    src: "/images/app/wallet.png",
    caption: "Claim free daily ANML, send & receive privately.",
  },
  {
    id: "stake",
    label: "Stake",
    src: "/images/app/stake.png",
    caption: "Auto-compounding private ERTH staking.",
  },
  {
    id: "liquidity",
    label: "Liquidity",
    src: "/images/app/liquidity.png",
    caption: "Earn swap fees + daily ERTH emissions.",
  },
  {
    id: "swap",
    label: "Swap",
    src: "/images/app/swap.png",
    caption: "Shielded ERTH / ANML swaps proven on-device.",
  },
  {
    id: "govern",
    label: "Govern",
    src: "/images/app/govern.png",
    caption: "Direct Caretaker, Groundworks & chain proposals.",
  },
];

export default function PhoneShowcase() {
  const [active, setActive] = useState("wallet");
  const current = SCREENS.find((s) => s.id === active) ?? SCREENS[0];

  return (
    <div className={styles.wrap}>
      <div className={styles.phoneFrame}>
        <div className={styles.screenViewport}>
          {SCREENS.map((s) => (
            <img
              key={s.id}
              src={s.src}
              alt={`Earth Wallet ${s.label} screen`}
              className={`${styles.screenImg} ${s.id === active ? styles.screenImgActive : ""}`}
              loading={s.id === "wallet" ? "eager" : "lazy"}
            />
          ))}
        </div>
      </div>

      <div className={styles.controls} role="tablist" aria-label="Earth Wallet screens">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === active}
            onClick={() => setActive(s.id)}
            className={`${styles.pill} ${s.id === active ? styles.pillActive : ""}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <p className={styles.caption}>{current.caption}</p>
    </div>
  );
}
