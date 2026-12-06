import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import * as explorer from "../chain/explorer";
import { CopyButton, formatDateTime, Row, SearchBar, short } from "../components/ExplorerBits";
import styles from "./Pages.module.css";

export default function ExplorerBlock() {
  const { height } = useParams();
  const [blk, setBlk] = useState(null);
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      explorer.block(height).catch(() => null),
      explorer.txsAtHeight(height).catch(() => []),
    ]).then(([b, t]) => {
      if (cancelled) return;
      setBlk(b);
      setTxs(t ?? []);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [height]);

  const hNum = Number(height);

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">Block Details</span>
          <h1 className="page-title mono">Block #{Number.isFinite(hNum) ? hNum.toLocaleString() : height}</h1>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}

      {loading ? (
        <div className="card empty-state">Loading block…</div>
      ) : !blk ? (
        <div className="card empty-state">Block not found.</div>
      ) : (
        <>
          <section className={`card ${styles.sectionGap}`}>
            <div className="card-header">
              <h2 className="card-title">Header</h2>
              <div style={{ display: "flex", gap: 8 }}>
                {blk.height > 1 && (
                  <Link className="btn btn-secondary btn-sm" to={`/explorer/block/${blk.height - 1}`}>
                    ← Prev
                  </Link>
                )}
                <Link className="btn btn-secondary btn-sm" to={`/explorer/block/${blk.height + 1}`}>
                  Next →
                </Link>
              </div>
            </div>
            <div className="kv-list">
              <Row label="Height"><span className="mono">{blk.height.toLocaleString()}</span></Row>
              <Row label="Timestamp">{formatDateTime(blk.time)}</Row>
              <Row label="Chain ID"><span className="mono">{blk.chainId}</span></Row>
              <Row label="Block Hash">
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <span className="mono" style={{ fontSize: 13 }}>{blk.hash || "—"}</span>
                  {blk.hash && <CopyButton value={blk.hash} />}
                </div>
              </Row>
              <Row label="Proposer"><span className="mono" style={{ fontSize: 13 }}>{blk.proposer}</span></Row>
              <Row label="Transactions">{blk.txCount}</Row>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Transactions ({txs.length})</h2>
            </div>
            {txs.length ? (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Hash</th>
                      <th>Messages</th>
                      <th className="num">Gas Used</th>
                      <th className="num">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txs.map((t) => (
                      <tr key={t.hash}>
                        <td className="mono" style={{ fontSize: 13 }}>
                          <Link className="inline-link" to={`/explorer/tx/${t.hash}`}>
                            {short(t.hash, 10, 8)}
                          </Link>
                        </td>
                        <td>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {(t.types.length ? t.types : ["Tx"]).map((ty, i) => (
                              <span key={i} className="pill pill-neutral mono">{ty}</span>
                            ))}
                          </div>
                        </td>
                        <td className="num mono">{t.gasUsed.toLocaleString()}</td>
                        <td className="num">
                          <span className={`pill ${t.success ? "pill-sprout" : "pill-danger"}`}>
                            {t.success ? "Success" : `Error ${t.code}`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">No transactions in this block.</div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
