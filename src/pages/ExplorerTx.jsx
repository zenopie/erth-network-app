import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import * as explorer from "../chain/explorer";
import { symbolOf } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import { CopyButton, formatDateTime, Row, SearchBar, short } from "../components/ExplorerBits";
import styles from "./Pages.module.css";

export default function ExplorerTx() {
  const { hash } = useParams();
  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    explorer
      .txByHash(hash)
      .then((t) => !cancelled && setTx(t))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [hash]);

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">Transaction</span>
          <h1 className="page-title mono" style={{ fontSize: "clamp(20px, 3vw, 28px)" }}>
            {short(hash, 14, 10)}
          </h1>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}

      {loading ? (
        <div className="card empty-state">Loading transaction…</div>
      ) : !tx ? (
        <div className="card empty-state">Transaction not found.</div>
      ) : (
        <>
          <section className={`card ${styles.sectionGap}`}>
            <div className="card-header">
              <h2 className="card-title">Summary</h2>
              <span className={`pill ${tx.success ? "pill-sprout" : "pill-danger"}`}>
                {tx.success ? "Success" : `Failed (code ${tx.code})`}
              </span>
            </div>
            <div className="kv-list">
              <Row label="Hash">
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <span className="mono" style={{ fontSize: 13 }}>{tx.hash}</span>
                  <CopyButton value={tx.hash} />
                </div>
              </Row>
              <Row label="Block">
                <Link className="inline-link mono" to={`/explorer/block/${tx.height}`}>
                  #{tx.height.toLocaleString()}
                </Link>
              </Row>
              <Row label="Timestamp">{formatDateTime(tx.timestamp)}</Row>
              <Row label="Gas">
                {tx.gasUsed.toLocaleString()} / {tx.gasWanted.toLocaleString()}
              </Row>
              <Row label="Fee">
                {tx.fee.length
                  ? tx.fee.map((c) => `${formatAmount(c.amount, c.denom)} ${symbolOf(c.denom)}`).join(", ")
                  : "Shielded / 0"}
              </Row>
              {tx.memo && <Row label="Memo">{tx.memo}</Row>}
              {!tx.success && tx.rawLog && (
                <Row label="Error Log">
                  <span style={{ color: "var(--danger-ink)" }}>{tx.rawLog}</span>
                </Row>
              )}
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="card-title" style={{ marginBottom: 12 }}>
              Messages ({tx.messages.length})
            </h2>
            <pre className={`mono ${styles.codeBox}`}>
              {JSON.stringify(tx.messages, null, 2)}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}
