import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as bank from "../chain/bank";
import * as shielded from "../chain/shielded";
import * as shieldedStaking from "../chain/shieldedStaking";
import { UERTH } from "../chain/config";
import { symbolOf } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import { CopyButton, SearchBar, short } from "../components/ExplorerBits";

const REFRESH_MS = 10000;

const assetLabel = (denom) => {
  const [head, ...rest] = denom.split("/");
  if (!rest.length) return symbolOf(denom);
  return `${head} · ${short(rest.join("/"), 16, 6)}`;
};

export default function ExplorerShielded() {
  const [tree, setTree] = useState(null);
  const [rows, setRows] = useState(null);
  const [params, setParams] = useState(null);
  const [stakeTree, setStakeTree] = useState(null);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      shieldedStaking.stakeTree().then((st) => !cancelled && setStakeTree(st)).catch(() => {});
      const [t, ts, as, p] = await Promise.all([
        shielded.tree(),
        shielded.turnstiles(),
        shielded.assets(),
        shielded.params(),
      ]);
      if (cancelled) return;
      if (!t && !ts) setError("Could not reach the shielded module.");
      else setError("");
      setTree(t);
      setParams(p);

      const byDenom = new Map((ts ?? []).map((x) => [x.denom, x]));
      for (const a of as ?? []) {
        if (!byDenom.has(a.denom)) byDenom.set(a.denom, { denom: a.denom, in: "0", out: "0", held: "0" });
      }
      const list = [...byDenom.values()];
      const hasSupply = (d) => !d.includes("/") || d.startsWith("ibc/") || d.startsWith("dexlp/");
      const supplies = await Promise.all(
        list.map((x) => (hasSupply(x.denom) ? bank.supplyOrNull(x.denom) : null)),
      );
      if (cancelled) return;
      setRows(
        list
          .map((x, i) => ({ ...x, supply: supplies[i] }))
          .sort((a, b) => (a.denom === UERTH ? -1 : b.denom === UERTH ? 1 : a.denom.localeCompare(b.denom))),
      );
    };

    load().catch((err) => !cancelled && setError(err.message));
    const id = setInterval(() => load().catch(() => {}), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">x/shielded · Public Turnstiles</span>
          <h1 className="page-title">Shielded Pool</h1>
          <p className="page-lead">
            Owners, balances, and transfers inside the shielded pool stay encrypted. Turnstiles publicly account for everything entering and leaving the pool so total supply integrity is always verifiable.
          </p>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}
      {error && <div className="banner-error">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Shielded Notes</span>
          <span className="stat-value">{tree ? tree.size.toLocaleString() : "—"}</span>
          <span className="stat-note">Total note commitments</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Stake Notes</span>
          <span className="stat-value">{stakeTree ? stakeTree.size.toLocaleString() : "—"}</span>
          <span className="stat-note">x/shieldedstaking tree</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Latest Anchor Height</span>
          <span className="stat-value">
            {tree?.anchor ? (
              <Link className="inline-link" to={`/explorer/block/${tree.anchor.height}`}>
                #{tree.anchor.height.toLocaleString()}
              </Link>
            ) : (
              "—"
            )}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Min Private Tx Fee</span>
          <span className="stat-value">
            {params ? `${formatAmount(params.minFee, UERTH)} ERTH` : "—"}
          </span>
          {tree?.anchor?.root && (
            <div style={{ marginTop: 4 }}>
              <CopyButton value={tree.anchor.root} label="Copy anchor root" />
            </div>
          )}
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Asset Turnstiles</h2>
            <div className="card-subtitle">Total coins entered, exited, and currently held inside the shielded pool</div>
          </div>
        </div>
        {!rows ? (
          <div className="empty-state">Loading turnstiles…</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No assets admitted to the shielded pool yet.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th className="num">Held in Pool</th>
                  <th className="num">Total In</th>
                  <th className="num">Total Out</th>
                  <th className="num">Total Supply</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.denom}>
                    <td style={{ fontWeight: 600 }}>{assetLabel(r.denom)}</td>
                    <td className="num" style={{ fontWeight: 600, color: "var(--sprout)" }}>
                      {formatAmount(r.held, r.denom)}
                    </td>
                    <td className="num">{formatAmount(r.in, r.denom)}</td>
                    <td className="num">{formatAmount(r.out, r.denom)}</td>
                    <td className="num">{r.supply ? formatAmount(r.supply, r.denom) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
