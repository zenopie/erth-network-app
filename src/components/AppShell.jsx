import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ErrorBoundary from "./ErrorBoundary";
import { ArrowUpRightIcon, CloseIcon, MenuIcon, PhoneIcon } from "./Icons";
import { DOCS_URL, EARTH_CHAIN_ID, GITHUB_URL, RELEASES_URL } from "../chain/config";
import styles from "./AppShell.module.css";

const NETWORK_TABS = [
  { to: "/network", label: "Overview" },
  { to: "/anml", label: "ANML" },
  { to: "/markets", label: "Markets" },
  { to: "/stake-erth", label: "Staking" },
  { to: "/governance", label: "Governance" },
  { to: "/caretaker-fund", label: "Caretaker Fund" },
  { to: "/groundworks-fund", label: "Groundworks Fund" },
];

const NETWORK_PATHS = new Set(NETWORK_TABS.map((t) => t.to));

export default function AppShell({ children }) {
  const { pathname, hash } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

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

  const inNetwork = NETWORK_PATHS.has(pathname);
  const inExplorer = pathname.startsWith("/explorer");

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Link to="/" className={styles.brand} aria-label="Earth Network home">
            <img src="/images/logo.png" alt="" />
            <span>Earth Network</span>
            <span className={styles.brandTag}>{EARTH_CHAIN_ID}</span>
          </Link>

          <nav className={styles.nav} aria-label="Primary">
            <Link
              to="/"
              className={`${styles.navLink} ${pathname === "/" ? styles.navLinkActive : ""}`}
            >
              Home
            </Link>
            <Link
              to="/network"
              className={`${styles.navLink} ${inNetwork ? styles.navLinkActive : ""}`}
            >
              Network
            </Link>
            <Link
              to="/explorer"
              className={`${styles.navLink} ${inExplorer ? styles.navLinkActive : ""}`}
            >
              Explorer
            </Link>
            <Link
              to="/handles"
              className={`${styles.navLink} ${pathname === "/handles" ? styles.navLinkActive : ""}`}
            >
              Handles
            </Link>
            <a
              href={DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.navLink}
            >
              Docs <ArrowUpRightIcon size={14} />
            </a>
          </nav>

          <div className={styles.headerActions}>
            <Link to="/#get-app" className={`btn btn-primary btn-sm ${styles.desktopCta}`}>
              <PhoneIcon size={15} />
              Get Earth Wallet
            </Link>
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
          Documentation <ArrowUpRightIcon size={16} />
        </a>

        <div className={styles.mobileSectionLabel}>Live Network Data</div>
        {NETWORK_TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`${styles.mobileNavLink} ${pathname === t.to ? styles.mobileNavLinkActive : ""}`}
          >
            {t.label}
          </Link>
        ))}

        <div className={styles.mobileCtaWrap}>
          <Link to="/#get-app" className="btn btn-primary btn-lg" style={{ width: "100%" }}>
            <PhoneIcon size={17} />
            Get Earth Wallet
          </Link>
        </div>
      </div>

      {inNetwork && (
        <nav className={styles.subnav} aria-label="Network sections">
          <div className={`container ${styles.subnavInner}`}>
            {NETWORK_TABS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                className={`${styles.subnavLink} ${pathname === t.to ? styles.subnavLinkActive : ""}`}
              >
                {t.label}
              </Link>
            ))}
          </div>
        </nav>
      )}

      <main className={styles.main}>
        <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
      </main>

      <footer className={styles.footer}>
        <div className="container">
          <div className={styles.footerGrid}>
            <div>
              <Link to="/" className={styles.footerBrand}>
                <img src="/images/logo.png" alt="" />
                <span>Earth Network</span>
              </Link>
              <p className={styles.footerTagline}>
                People are private; power and public money are public. A sovereign proof-of-personhood blockchain built for humans and capital alike.
              </p>
              <div className={styles.footerTrust}>
                <span className="live-dot" />
                <span>Read-only site · Zero cookies · Zero tracking</span>
              </div>
            </div>

            <div>
              <div className={styles.footerColTitle}>Network</div>
              <ul className={styles.footerLinks}>
                <li><Link to="/network">Network Overview</Link></li>
                <li><Link to="/anml">ANML &amp; Personhood</Link></li>
                <li><Link to="/markets">Markets &amp; Pools</Link></li>
                <li><Link to="/stake-erth">Validators &amp; Staking</Link></li>
                <li><Link to="/governance">Bicameral Governance</Link></li>
                <li><Link to="/caretaker-fund">Caretaker Fund</Link></li>
                <li><Link to="/groundworks-fund">Groundworks Fund</Link></li>
              </ul>
            </div>

            <div>
              <div className={styles.footerColTitle}>Explorer</div>
              <ul className={styles.footerLinks}>
                <li><Link to="/explorer">Blocks &amp; Transactions</Link></li>
                <li><Link to="/explorer/registrations">Global Registrations</Link></li>
                <li><Link to="/explorer/shielded">Shielded Pool</Link></li>
                <li><Link to="/explorer/validators">Validator Uptime</Link></li>
                <li><Link to="/explorer/burns">ERTH &amp; ANML Burns</Link></li>
                <li><Link to="/handles">Handle Directory</Link></li>
              </ul>
            </div>

            <div>
              <div className={styles.footerColTitle}>Ecosystem</div>
              <ul className={styles.footerLinks}>
                <li><Link to="/#get-app">Get Earth Wallet</Link></li>
                <li>
                  <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">
                    Documentation <ArrowUpRightIcon size={13} />
                  </a>
                </li>
                <li>
                  <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                    Chain Source <ArrowUpRightIcon size={13} />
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
            <span>Earth Network · Chain ID: {EARTH_CHAIN_ID}</span>
            <span>No third-party scripts or fonts · All chain data read directly from public endpoints</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
