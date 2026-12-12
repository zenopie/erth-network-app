import React from "react";
import { Link } from "react-router-dom";
import {
  AndroidIcon,
  AppleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
} from "../../components/Icons";
import {
  APP_STORE_URL,
  DOCS_URL,
  GITHUB_URL,
  MOBILE_RELEASES_URL,
  PLAY_STORE_URL,
} from "../../chain/config";
import styles from "../Home.module.css";

export default function GetAppSection() {
  return (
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
                  href={MOBILE_RELEASES_URL}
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
                  href={MOBILE_RELEASES_URL}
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
  );
}
