import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import WalletBanner from "../components/WalletBanner";
import { ArrowRightIcon } from "../components/Icons";
import * as bank from "../chain/bank";
import * as dex from "../chain/dex";
import * as explorer from "../chain/explorer";
import * as gov from "../chain/gov";
import * as personhood from "../chain/personhood";
import * as shielded from "../chain/shielded";
import * as shieldedStaking from "../chain/shieldedStaking";
import * as staking from "../chain/staking";
import { UANML, UERTH } from "../chain/config";
import { logoOf, symbolOf } from "../chain/tokens";
import { formatAmount } from "../utils/formatUtils";
import styles from "./Pages.module.css";

export default function Network() {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      explorer.latestBlock().catch(() => null),
      bank.supplyOrNull(UERTH).catch(() => null),
      bank.supplyOrNull(UANML).catch(() => null),
      staking.totalBonded().catch(() => null),
      personhood.registrationCount().catch(() => null),
      personhood.caretakerVoterCount().catch(() => null),
      shielded.tree().catch(() => null),
      dex.pools().catch(() => []),
      shieldedStaking.validators().catch(() => null),
      gov.proposals(5).catch(() => []),
    ]).then(([block, erthSupply, anmlSupply, bonded, humans, caretakerVoters, tree, pools, vals, proposals]) => {
      if (cancelled) return;
      setState({
        loading: false,
        block,
        erthSupply,
        anmlSupply,
        bonded,
        humans,
        caretakerVoters,
        tree,
        pools: pools ?? [],
        validators: vals?.validators ?? [],
        proposals: proposals ?? [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeValidators = (state.validators ?? []).filter((v) => v.bonded).length;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">Live Mainnet Telemetry</span>
          <h1 className="page-title">Network Overview</h1>
          <p className="page-lead">
            Public state of Earth Network read directly from the chain&rsquo;s REST and RPC endpoints. Individual balances, stakes, and votes stay private on users&rsquo; phones.
          </p>
        </div>
        {state.block && (
          <Link to={`/explorer/block/${state.block.height}`} className="pill pill-sprout mono">
            <span className="live-dot" />
            Block #{state.block.height.toLocaleString()}
          </Link>
        )}
      </div>

      <WalletBanner />

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">ERTH Supply</span>
          <span className="stat-value">
            {state.erthSupply ? `${formatAmount(state.erthSupply, UERTH)}` : "—"}
          </span>
          <span className="stat-note">4 ERTH/sec across 4 pillars</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">ANML Supply</span>
          <span className="stat-value">
            {state.anmlSupply ? `${formatAmount(state.anmlSupply, UANML)}` : "—"}
          </span>
          <span className="stat-note">100% shielded · 1/human/day</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Bonded ERTH</span>
          <span className="stat-value">
            {state.bonded ? `${formatAmount(state.bonded, UERTH)}` : "—"}
          </span>
          <span className="stat-note">{activeValidators} bonded validator{activeValidators === 1 ? "" : "s"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Registered Humans</span>
          <span className="stat-value">
            {state.humans !== null && state.humans !== undefined ? state.humans.toLocaleString() : "—"}
          </span>
          <span className="stat-note">
            {state.caretakerVoters != null ? `${state.caretakerVoters.toLocaleString()} active Caretaker voters` : "On-device passport proofs"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Shielded Notes</span>
          <span className="stat-value">
            {state.tree ? state.tree.size.toLocaleString() : "—"}
          </span>
          <span className="stat-note">
            <Link to="/explorer/shielded" className="inline-link">View shielded pool →</Link>
          </span>
        </div>
      </div>

      <div className={styles.grid2}>
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">AMM Liquidity Pools</h2>
              <div className="card-subtitle">Every pool pairs ERTH with one spoke asset</div>
            </div>
            <Link to="/markets" className="inline-link" style={{ fontSize: 13.5 }}>
              All markets <ArrowRightIcon size={13} />
            </Link>
          </div>
          {state.pools?.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Pair</th>
                    <th className="num">ERTH Reserve</th>
                    <th className="num">Token Reserve</th>
                  </tr>
                </thead>
                <tbody>
                  {state.pools.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <span className="coin-chip">
                          <img src={logoOf(p.tokenDenom)} alt="" />
                          <span>ERTH / {symbolOf(p.tokenDenom)}</span>
                        </span>
                      </td>
                      <td className="num">{formatAmount(p.erthReserve, UERTH)} ERTH</td>
                      <td className="num">
                        {formatAmount(p.tokenReserve, p.tokenDenom)} {symbolOf(p.tokenDenom)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">{state.loading ? "Loading pools…" : "No liquidity pools yet."}</div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Governance Proposals</h2>
              <div className="card-subtitle">Bicameral: stake chamber + 2/3 human Assembly</div>
            </div>
            <Link to="/governance" className="inline-link" style={{ fontSize: 13.5 }}>
              Governance <ArrowRightIcon size={13} />
            </Link>
          </div>
          {state.proposals?.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Proposal</th>
                    <th className="num">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {state.proposals.map((p) => (
                    <tr key={p.id}>
                      <td className="mono">#{p.id}</td>
                      <td>{p.title}</td>
                      <td className="num">
                        <span className="pill pill-neutral">
                          {p.status.replace("PROPOSAL_STATUS_", "").replaceAll("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">{state.loading ? "Loading proposals…" : "No proposals submitted yet."}</div>
          )}
        </section>
      </div>

      <div className={styles.grid3}>
        <Link to="/caretaker-fund" className="card card-pad">
          <span className="eyebrow">1 ERTH / sec · Persons</span>
          <h3 className="card-title" style={{ marginTop: 8, fontSize: 18 }}>Caretaker Fund</h3>
          <p className="card-subtitle" style={{ marginTop: 6, fontSize: 14 }}>
            One human, one anonymous vote directing public-goods emission continuously.
          </p>
        </Link>

        <Link to="/groundworks-fund" className="card card-pad">
          <span className="eyebrow">1 ERTH / sec · Capital</span>
          <h3 className="card-title" style={{ marginTop: 8, fontSize: 18 }}>Groundworks Fund</h3>
          <p className="card-subtitle" style={{ marginTop: 6, fontSize: 14 }}>
            Stake-weighted allocation stream funding protocol liquidity and ecosystem infrastructure.
          </p>
        </Link>

        <Link to="/explorer/registrations" className="card card-pad">
          <span className="eyebrow">Proof of Personhood</span>
          <h3 className="card-title" style={{ marginTop: 8, fontSize: 18 }}>Global Registrations</h3>
          <p className="card-subtitle" style={{ marginTop: 6, fontSize: 14 }}>
            Live world map of aggregate passport registrations by issuing country and identity tree root.
          </p>
        </Link>
      </div>
    </div>
  );
}
