import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import countries from "i18n-iso-countries";
import enLocale from "i18n-iso-countries/langs/en.json";
import * as personhood from "../chain/personhood";
import { CopyButton, SearchBar, short } from "../components/ExplorerBits";
import styles from "./Pages.module.css";

countries.registerLocale(enLocale);

const loadAtlas = () => import("world-atlas/countries-50m.json").then((m) => m.default);
const NON_COUNTRY = new Set(["EU", "UN", "ZZ"]);
const numericOf = (alpha2) => countries.alpha2ToNumeric(alpha2) ?? null;
const nameOf = (alpha2) => countries.getName(alpha2, "en") ?? alpha2;

const shadeFor = (count, max) => {
  if (!count) return "#edf0ec";
  const t = max > 1 ? Math.log(count + 1) / Math.log(max + 1) : 1;
  const light = 84 - t * 48;
  return `hsl(141, 68%, ${light}%)`;
};

export default function ExplorerRegistrations() {
  const [rows, setRows] = useState([]);
  const [tree, setTree] = useState(null);
  const [live, setLive] = useState(null);
  const [atlas, setAtlas] = useState(null);
  const [hover, setHover] = useState(null);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    loadAtlas().then(setAtlas).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      personhood.registrationCountries().catch((err) => {
        if (!cancelled) setError(err.message);
        return [];
      }),
      personhood.identityTree().catch(() => null),
      personhood.registrationCount().catch(() => null),
    ]).then(([r, t, c]) => {
      if (cancelled) return;
      setRows(r);
      setTree(t);
      setLive(c);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const byNumeric = useMemo(() => {
    const m = new Map();
    for (const r of rows) {
      if (!r.country || NON_COUNTRY.has(r.country)) continue;
      const n = numericOf(r.country);
      if (n) m.set(String(Number(n)), r);
    }
    return m;
  }, [rows]);

  const total = rows.reduce((s, r) => s + r.count, 0);
  const max = rows.reduce((m, r) => (r.country && !NON_COUNTRY.has(r.country) ? Math.max(m, r.count) : m), 0);
  const placed = rows.filter((r) => r.country && !NON_COUNTRY.has(r.country));

  return (
    <div className="page-wrap">
      <Link className="back-link" to="/explorer">← Back to Explorer</Link>
      <div className="page-header">
        <div>
          <span className="eyebrow">x/personhood · Aggregate Human Registry</span>
          <h1 className="page-title">Global Registrations</h1>
          <p className="page-lead">
            Aggregate human headcount by passport issuing country and current identity tree state. Individual passport nullifiers are intentionally never queried here.
          </p>
        </div>
        <SearchBar onError={setSearchError} />
      </div>

      {searchError && <div className="banner-warn">{searchError}</div>}
      {error && <div className="banner-error">Could not load registrations: {error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Registered Humans</span>
          <span className="stat-value">{(live ?? total).toLocaleString()}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Countries Represented</span>
          <span className="stat-value">{placed.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Identity Tree Leaves</span>
          <span className="stat-value">{tree ? tree.size.toLocaleString() : "—"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Latest Identity Root</span>
          <span className="stat-value mono" style={{ fontSize: 15 }}>
            {tree?.latestRoot ? short(tree.latestRoot, 10, 8) : "—"}
          </span>
          {tree?.latestRoot && (
            <div style={{ marginTop: 4 }}>
              <CopyButton value={tree.latestRoot} label="Copy root" />
            </div>
          )}
        </div>
      </div>

      <section className={`card ${styles.sectionGap}`}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Issuing Countries</h2>
            <div className="card-subtitle">
              {hover ? `${hover.name}: ${hover.count.toLocaleString()} registration${hover.count === 1 ? "" : "s"}` : "Hover a country to inspect aggregate count"}
            </div>
          </div>
        </div>
        <div className={styles.mapWrap}>
          {atlas ? (
            <ComposableMap projectionConfig={{ scale: 145 }} style={{ width: "100%", height: "auto" }}>
              <Geographies geography={atlas}>
                {({ geographies }) =>
                  geographies.map((geo) => {
                    const hit = byNumeric.get(String(Number(geo.id)));
                    const count = hit?.count ?? 0;
                    return (
                      <Geography
                        key={geo.rsmKey}
                        geography={geo}
                        fill={shadeFor(count, max)}
                        stroke="#ffffff"
                        strokeWidth={0.5}
                        onMouseEnter={() =>
                          setHover({ name: geo.properties?.name || (hit ? nameOf(hit.country) : "Country"), count })
                        }
                        onMouseLeave={() => setHover(null)}
                        style={{
                          default: { outline: "none" },
                          hover: { fill: count ? "#00822d" : "#dde3de", outline: "none" },
                          pressed: { outline: "none" },
                        }}
                      />
                    );
                  })
                }
              </Geographies>
            </ComposableMap>
          ) : (
            <div className="empty-state">Loading world map…</div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Breakdown by Country</h2>
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>ISO Code</th>
                  <th className="num">Registrations</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.country || "unknown"}>
                    <td style={{ fontWeight: 550 }}>{r.country ? nameOf(r.country) : "Unspecified issuer"}</td>
                    <td className="mono">{r.country || "—"}</td>
                    <td className="num">{r.count.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">No registrations recorded yet.</div>
        )}
      </section>
    </div>
  );
}
