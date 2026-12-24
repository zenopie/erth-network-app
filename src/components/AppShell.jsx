import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ErrorBoundary from "./ErrorBoundary";
import { ArrowUpRightIcon, CloseIcon, MenuIcon } from "./Icons";
import { DOCS_URL, EARTH_CHAIN_ID, GITHUB_URL, RELEASES_URL, UERTH } from "../chain/config";
import { useEarthWallet } from "../wallet/WalletContext";
import { formatAmount } from "../utils/format";
import styles from "./AppShell.module.css";

const EARN_PATHS = new Set(["/earn", "/markets", "/stake-erth", "/anml", "/network"]);
const GOVERN_PATHS = new Set(["/govern", "/governance", "/caretaker-fund", "/groundworks-fund"]);

export default function AppShell({ children }) {
  const { pathname, hash } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { installed, connected, connecting, account, connect } = useEarthWallet();

  const totalErthMicro = account
    ? (
        BigInt(account.shieldedBalances?.[UERTH] ?? "0") +
        BigInt(account.publicBalances?.[UERTH] ?? "0")
      ).toString()
    : "0";
  const accountAddr = account ? account.address || account.shieldedAddress || "" : "";
  const accountLabel = account
    ? account.handle
      ? `@${account.handle}`
      : accountAddr
        ? `${accountAddr.slice(0, 9)}…${accountAddr.slice(-4)}`
        : "Wallet"
    : "";

  useEffect(() => {
    setMenuOpen(false);
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  const inEarn = EARN_PATHS.has(pathname);
  const inGovern = GOVERN_PATHS.has(pathname);
  const inExplorer = pathname.startsWith("/explorer") || pathname === "/handles";

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Link to="/" className={styles.brand} aria-label="Earth Network home">
            <img src="/images/app-icon.png" alt="" className={styles.brandIcon} />
            <span>Earth</span>
          </Link>

          <nav className={styles.nav} aria-label="Primary">
            <Link
              to="/"
              className={`${styles.navLink} ${pathname === "/" ? styles.navLinkActive : ""}`}
            >
              Home
            </Link>
            <Link
              to="/wallet"
              className={`${styles.navLink} ${pathname === "/wallet" ? styles.navLinkActive : ""}`}
            >
              Wallet
            </Link>
            <Link
              to="/earn"
              className={`${styles.navLink} ${inEarn ? styles.navLinkActive : ""}`}
            >
              Earn
            </Link>
            <Link
              to="/govern"
              className={`${styles.navLink} ${inGovern ? styles.navLinkActive : ""}`}
            >
              Govern
            </Link>
            <Link
              to="/explorer"
              className={`${styles.navLink} ${inExplorer ? styles.navLinkActive : ""}`}
            >
              Explorer
            </Link>
          </nav>

          <div className={styles.headerActions}>
            {connected ? (
              <Link to="/wallet" className={styles.walletPill}>
                <span className={styles.walletDot} />
                <span>{accountLabel}</span>
                <span className={styles.walletBal}>{formatAmount(totalErthMicro, UERTH)} ERTH</span>
              </Link>
            ) : installed ? (
              <button
                type="button"
                className={`btn btn-primary btn-sm ${styles.desktopCta}`}
                disabled={connecting}
                onClick={() => void connect()}
              >
                {connecting ? "Connecting…" : "Connect Wallet"}
              </button>
            ) : (
              <Link to="/wallet" className={`btn btn-primary btn-sm ${styles.desktopCta}`}>
                Connect Wallet
              </Link>
            )}
            <button
              type="button"
              className={styles.menuBtn}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
            </button>
          </div>
        </div>
      </header>

      <div className={`${styles.mobileMenu} ${menuOpen ? styles.mobileMenuOpen : ""}`}>
        <Link
          to="/"
          className={`${styles.mobileNavLink} ${pathname === "/" ? styles.mobileNavLinkActive : ""}`}
        >
          Home
        </Link>
        <Link
          to="/wallet"
          className={`${styles.mobileNavLink} ${pathname === "/wallet" ? styles.mobileNavLinkActive : ""}`}
        >
          Wallet
        </Link>
        <Link
          to="/earn"
          className={`${styles.mobileNavLink} ${inEarn ? styles.mobileNavLinkActive : ""}`}
        >
          Earn
        </Link>
        <Link
          to="/govern"
          className={`${styles.mobileNavLink} ${inGovern ? styles.mobileNavLinkActive : ""}`}
        >
          Govern
        </Link>
        <Link
          to="/explorer"
          className={`${styles.mobileNavLink} ${inExplorer ? styles.mobileNavLinkActive : ""}`}
        >
          Explorer
        </Link>
        <Link
          to="/handles"
          className={`${styles.mobileNavLink} ${pathname === "/handles" ? styles.mobileNavLinkActive : ""}`}
        >
          Handle Directory
        </Link>
        <a
          href={DOCS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.mobileNavLink}
        >
          Docs <ArrowUpRightIcon size={16} />
        </a>

        <div className={styles.mobileCtaWrap}>
          {connected ? (
            <Link to="/wallet" className="btn btn-primary btn-lg" style={{ width: "100%" }}>
              {accountLabel} · {formatAmount(totalErthMicro, UERTH)} ERTH
            </Link>
          ) : installed ? (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ width: "100%" }}
              disabled={connecting}
              onClick={() => {
                setMenuOpen(false);
                void connect();
              }}
            >
              {connecting ? "Connecting…" : "Connect Earth Wallet"}
            </button>
          ) : (
            <Link to="/wallet" className="btn btn-primary btn-lg" style={{ width: "100%" }}>
              Connect Earth Wallet
            </Link>
          )}
        </div>
      </div>

      <main className={styles.main}>
        <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
      </main>

      <footer className={styles.footer}>
        <div className="container">
          <div className={styles.footerGrid}>
            <div>
              <Link to="/" className={styles.footerBrand}>
                <img src="/images/app-icon.png" alt="" className={styles.footerIcon} />
                <span>Earth Network</span>
              </Link>
              <p className={styles.footerTagline}>
                Money for humans. Private by default. Companion explorer and live network monitor for Earth Wallet.
              </p>
              <div className={styles.footerTrust}>
                <span className="live-dot" />
                <span>Direct client-to-chain · Local ZK proofs · Zero tracking</span>
              </div>
            </div>

            <div>
              <div className={styles.footerColTitle}>Companion</div>
              <ul className={styles.footerLinks}>
                <li><Link to="/earn">Earn · Stake &amp; Pools</Link></li>
                <li><Link to="/govern">Govern · Streams &amp; Proposals</Link></li>
                <li><Link to="/anml">ANML &amp; Personhood</Link></li>
                <li><Link to="/handles">Handle Directory</Link></li>
              </ul>
            </div>

            <div>
              <div className={styles.footerColTitle}>Explorer</div>
              <ul className={styles.footerLinks}>
                <li><Link to="/explorer">Blocks &amp; Transactions</Link></li>
                <li><Link to="/explorer/registrations">Global Registrations</Link></li>
                <li><Link to="/explorer/shielded">Shielded Pool</Link></li>
                <li><Link to="/explorer/validators">Validators</Link></li>
                <li><Link to="/explorer/burns">Burns</Link></li>
              </ul>
            </div>

            <div>
              <div className={styles.footerColTitle}>Earth Wallet</div>
              <ul className={styles.footerLinks}>
                <li><Link to="/#get-app">Download App</Link></li>
                <li>
                  <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">
                    Docs <ArrowUpRightIcon size={13} />
                  </a>
                </li>
                <li>
                  <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                    Source Code <ArrowUpRightIcon size={13} />
                  </a>
                </li>
                <li>
                  <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
                    Node Releases <ArrowUpRightIcon size={13} />
                  </a>
                </li>
                <li><Link to="/privacy-policy">Privacy Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <span>Earth Network · {EARTH_CHAIN_ID}</span>
            <span>All chain data read directly from public endpoints</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
