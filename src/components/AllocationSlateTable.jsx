import React from "react";
import { Link } from "react-router-dom";
import { UERTH } from "../chain/config";
import { percentString } from "../chain/tokens";
import { formatAmount, short } from "../utils/format";

export default function AllocationSlateTable({
  title = "Allocation Slate",
  subtitle,
  options = [],
  totalWeight = "0",
  loading = false,
  loadingLabel = "Loading options…",
  emptyLabel = "No active options.",
  showWeight = false,
  className = "",
}) {
  return (
    <section className={`card ${className}`.trim()}>
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          {subtitle && <div className="card-subtitle">{subtitle}</div>}
        </div>
      </div>
      {options.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Option</th>
                <th>Recipient</th>
                {showWeight && <th className="num">Weight</th>}
                <th className="num">Share</th>
                <th className="num">Accrued ERTH</th>
              </tr>
            </thead>
            <tbody>
              {options.map((o) => {
                const pct = percentString(o.amountAllocated, totalWeight ?? "0") ?? "0.0";
                return (
                  <tr key={o.id}>
                    <td className="mono">#{o.id}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {o.description || o.handler || `Option #${o.id}`}
                      </div>
                      <div style={{ width: 160, marginTop: 6 }}>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${Math.min(100, Number(pct))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: 13 }}>
                      {o.recipient ? (
                        <Link
                          className="inline-link"
                          to={`/explorer/account/${o.recipient}`}
                        >
                          {short(o.recipient, 12, 6)}
                        </Link>
                      ) : (
                        <span className="pill pill-neutral">
                          {o.handler || "Integrated"}
                        </span>
                      )}
                    </td>
                    {showWeight && (
                      <td className="num">{formatAmount(o.amountAllocated, UERTH)}</td>
                    )}
                    <td className="num" style={{ fontWeight: 600 }}>
                      {pct}%
                    </td>
                    <td className="num">{formatAmount(o.accumulated, UERTH)} ERTH</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">{loading ? loadingLabel : emptyLabel}</div>
      )}
    </section>
  );
}
