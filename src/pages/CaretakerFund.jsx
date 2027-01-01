import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AllocationSlateTable from "../components/AllocationSlateTable";
import WalletBanner from "../components/WalletBanner";
import * as allocation from "../chain/allocation";
import * as personhood from "../chain/personhood";
import { byBigDesc, percentString } from "../chain/tokens";
import { useEarthWallet } from "../wallet/WalletContext";
import styles from "./Pages.module.css";

const SLICE_COLORS = [
  "#00D632",
  "#06B6D4",
  "#F59E0B",
  "#8B5CF6",
  "#F43F5E",
  "#3B82F6",
  "#14B8A6",
  "#FB923C",
  "#EC4899",
  "#10B981",
];

function sliceColor(index) {
  return SLICE_COLORS[index % SLICE_COLORS.length];
}

function splitOptionText(opt) {
  const explicitTitle = String(opt?.title || "").trim();
  const raw = String(opt?.description || opt?.handler || "").trim();
  if (explicitTitle) {
    return { title: explicitTitle, subtitle: raw && raw !== explicitTitle ? raw : null };
  }
  if (!raw) return { title: `Option #${opt?.id ?? ""}`, subtitle: null };
  for (const sep of [" — ", " – ", " - ", ": ", " · "]) {
    const idx = raw.indexOf(sep);
    if (idx > 0 && idx <= 48) {
      const left = raw.slice(0, idx).trim();
      const right = raw.slice(idx + sep.length).trim();
      if (left && right) return { title: left, subtitle: right };
    }
  }
  return { title: raw, subtitle: null };
}

function splitEqually(ids, lockedMap) {
  if (!ids.length) return {};
  const unlocked = ids.filter((id) => lockedMap[id] == null);
  if (!unlocked.length) return { ...lockedMap };
  const lockedSum = ids.reduce((s, id) => s + (lockedMap[id] ?? 0), 0);
  const budget = Math.max(100 - lockedSum, unlocked.length);
  const out = { ...lockedMap };
  const base = Math.floor(budget / unlocked.length);
  const rem = budget % unlocked.length;
  unlocked.forEach((id, idx) => {
    out[id] = Math.max(1, base + (idx < rem ? 1 : 0));
  });
  return out;
}

function setSlicePercent(targetId, requested, order, weights, lockedSet) {
  if (!order.includes(targetId)) return null;
  if (order.length === 1) return { [targetId]: 100 };

  const otherLocked = order.filter((id) => id !== targetId && lockedSet.has(id));
  const otherUnlocked = order.filter((id) => id !== targetId && !lockedSet.has(id));
  if (!otherUnlocked.length) return null;

  const lockedSum = otherLocked.reduce((s, id) => s + (weights[id] ?? 1), 0);
  const maxAllowed = 100 - lockedSum - otherUnlocked.length;
  if (maxAllowed < 1) return null;

  const clamped = Math.min(Math.max(Math.round(requested), 1), maxAllowed);
  const remaining = 100 - lockedSum - clamped;
  const out = { ...weights, [targetId]: clamped };

  const pool = remaining - otherUnlocked.length;
  const oldSum = otherUnlocked.reduce((s, id) => s + Math.max(weights[id] ?? 1, 1), 0);
  const remainders = [];
  let used = 0;

  for (const id of otherUnlocked) {
    const ratio = oldSum > 0 ? Math.max(weights[id] ?? 1, 1) / oldSum : 1 / otherUnlocked.length;
    const exact = ratio * pool;
    const base = Math.floor(exact);
    out[id] = 1 + base;
    used += base;
    remainders.push([id, exact - base]);
  }
  let left = pool - used;
  remainders.sort((a, b) => b[1] - a[1]);
  for (const [id] of remainders) {
    if (left <= 0) break;
    out[id] = (out[id] ?? 1) + 1;
    left -= 1;
  }
  return out;
}

function dragBoundary(boundaryIndex, targetCum, order, weights, lockedSet) {
  if (boundaryIndex < 0 || boundaryIndex >= order.length - 1) return weights;
  let currentCum = 0;
  for (let i = 0; i <= boundaryIndex; i++) currentCum += weights[order[i]] ?? 1;
  const clamped = Math.min(Math.max(Math.round(targetCum), 1), 99);
  let delta = clamped - currentCum;
  if (delta === 0) return weights;

  const out = { ...weights };
  if (delta > 0) {
    let gainIdx = -1;
    for (let i = boundaryIndex; i >= 0; i--) {
      if (!lockedSet.has(order[i])) {
        gainIdx = i;
        break;
      }
    }
    if (gainIdx < 0) return weights;
    let moved = 0;
    for (let i = boundaryIndex + 1; i < order.length && delta > 0; i++) {
      const id = order[i];
      if (lockedSet.has(id)) continue;
      const cur = out[id] ?? 1;
      const take = Math.min(delta, Math.max(cur - 1, 0));
      if (take > 0) {
        out[id] = cur - take;
        moved += take;
        delta -= take;
      }
    }
    if (moved > 0) {
      const gainId = order[gainIdx];
      out[gainId] = (out[gainId] ?? 1) + moved;
    }
  } else {
    let need = -delta;
    let gainIdx = -1;
    for (let i = boundaryIndex + 1; i < order.length; i++) {
      if (!lockedSet.has(order[i])) {
        gainIdx = i;
        break;
      }
    }
    if (gainIdx < 0) return weights;
    let moved = 0;
    for (let i = boundaryIndex; i >= 0 && need > 0; i--) {
      const id = order[i];
      if (lockedSet.has(id)) continue;
      const cur = out[id] ?? 1;
      const take = Math.min(need, Math.max(cur - 1, 0));
      if (take > 0) {
        out[id] = cur - take;
        moved += take;
        need -= take;
      }
    }
    if (moved > 0) {
      const gainId = order[gainIdx];
      out[gainId] = (out[gainId] ?? 1) + moved;
    }
  }
  return out;
}

function addOptionToSlate(newId, preferredPercent, order, weights, lockedSet) {
  if (order.includes(newId)) return { order, weights, unlockedAll: false };
  if (!order.length) return { order: [newId], weights: { [newId]: 100 }, unlockedAll: false };
  const nextOrder = [...order, newId];
  const desired = preferredPercent ?? Math.min(20, Math.max(10, Math.floor(100 / nextOrder.length)));
  const seed = { ...weights, [newId]: 1 };
  const respectingLocks = setSlicePercent(newId, desired, nextOrder, seed, lockedSet);
  if (respectingLocks) {
    return { order: nextOrder, weights: respectingLocks, unlockedAll: false };
  }
  const balanced =
    setSlicePercent(newId, desired, nextOrder, seed, new Set()) ?? splitEqually(nextOrder, {});
  return { order: nextOrder, weights: balanced, unlockedAll: lockedSet.size > 0 };
}

function removeOptionFromSlate(id, order, weights, lockedSet) {
  const nextOrder = order.filter((k) => k !== id);
  if (!nextOrder.length) return { order: [], weights: {} };
  if (nextOrder.length === 1) return { order: nextOrder, weights: { [nextOrder[0]]: 100 } };
  const removed = weights[id] ?? 0;
  const out = {};
  for (const k of nextOrder) out[k] = weights[k] ?? 1;
  if (removed <= 0) return { order: nextOrder, weights: out };

  const unlocked = nextOrder.filter((k) => !lockedSet.has(k));
  const targets = unlocked.length ? unlocked : nextOrder;
  const sum = targets.reduce((s, k) => s + Math.max(out[k] ?? 1, 1), 0);
  const remainders = [];
  let distributed = 0;
  for (const tid of targets) {
    const ratio = sum > 0 ? Math.max(out[tid] ?? 1, 1) / sum : 1 / targets.length;
    const exact = ratio * removed;
    const add = Math.floor(exact);
    out[tid] = (out[tid] ?? 1) + add;
    distributed += add;
    remainders.push([tid, exact - add]);
  }
  let left = removed - distributed;
  remainders.sort((a, b) => b[1] - a[1]);
  for (const [tid] of remainders) {
    if (left <= 0) break;
    out[tid] = (out[tid] ?? 1) + 1;
    left -= 1;
  }
  return { order: nextOrder, weights: out };
}

export default function CaretakerFund() {
  const { connected, setCaretaker } = useEarthWallet();
  const [searchParams] = useSearchParams();
  const deepOptionId = useMemo(() => {
    const raw = searchParams.get("option") || searchParams.get("option_id");
    const parsed = raw ? Number(raw) : NaN;
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }, [searchParams]);

  const [view, setView] = useState(null);
  const [humans, setHumans] = useState(null);
  const [voters, setVoters] = useState(null);
  const [loading, setLoading] = useState(true);

  const [order, setOrder] = useState([]);
  const [weights, setWeights] = useState({});
  const [draftPercents, setDraftPercents] = useState({});
  const [locked, setLocked] = useState(() => new Set());
  const [lockNotice, setLockNotice] = useState("");
  const [addSelectId, setAddSelectId] = useState("");
  const [draggingBoundary, setDraggingBoundary] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [voteTx, setVoteTx] = useState("");
  const [voteErr, setVoteErr] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const ribbonRef = useRef(null);
  const seededRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      allocation.streamView(allocation.STREAM_CARETAKER).catch(() => null),
      personhood.registrationCount().catch(() => null),
      personhood.caretakerVoterCount().catch(() => null),
    ]).then(([v, h, c]) => {
      if (cancelled) return;
      setView(v);
      setHumans(h);
      setVoters(c);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const options = useMemo(
    () =>
      [...(view?.options ?? [])]
        .filter((o) => !o.removed)
        .sort((a, b) => byBigDesc(a.amountAllocated, b.amountAllocated)),
    [view],
  );

  const optionById = useMemo(() => {
    const map = new Map();
    for (const o of options) map.set(Number(o.id), o);
    return map;
  }, [options]);

  // Seed initial interactive slate (prioritizing ?option=<id> deep-link from Hoot)
  useEffect(() => {
    if (seededRef.current || !options.length) return;
    seededRef.current = true;
    if (deepOptionId && optionById.has(deepOptionId)) {
      setOrder([deepOptionId]);
      setWeights({ [deepOptionId]: 100 });
      return;
    }
    const seedIds = options.slice(0, Math.min(2, options.length)).map((o) => Number(o.id));
    setOrder(seedIds);
    setWeights(splitEqually(seedIds, {}));
  }, [options, deepOptionId, optionById]);

  const availableToAdd = useMemo(
    () => options.filter((o) => !order.includes(Number(o.id))),
    [options, order],
  );

  const cumulative = useMemo(() => {
    let acc = 0;
    return order.map((id) => {
      acc += weights[id] ?? 0;
      return acc;
    });
  }, [order, weights]);

  // Global pointer drag handler for the 100% Ribbon
  useEffect(() => {
    if (draggingBoundary == null) return;

    const onMove = (e) => {
      if (ribbonRef.current) {
        const rect = ribbonRef.current.getBoundingClientRect();
        const pct = Math.round(((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100);
        setWeights((cur) => dragBoundary(draggingBoundary, pct, order, cur, locked));
      }
    };
    const onUp = () => {
      setDraggingBoundary(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingBoundary, order, locked]);

  const deepOption = deepOptionId ? optionById.get(deepOptionId) : null;
  const deepShare = deepOption
    ? percentString(deepOption.amountAllocated, view?.totalWeight ?? "0") ?? "0.0"
    : null;

  const handleEqual = () => {
    const lockedMap = {};
    for (const id of locked) {
      if (weights[id] != null) lockedMap[id] = weights[id];
    }
    setDraftPercents({});
    setLockNotice("");
    setWeights(splitEqually(order, lockedMap));
  };

  const handleQuickBackDeep = (pct) => {
    if (!deepOptionId) return;
    setDraftPercents({});
    if (pct === 100) {
      setLocked(new Set());
      setLockNotice("");
      setOrder([deepOptionId]);
      setWeights({ [deepOptionId]: 100 });
      return;
    }
    if (pct === "equal") {
      const nextOrder = order.includes(deepOptionId) ? order : [...order, deepOptionId];
      setLocked(new Set());
      setLockNotice("");
      setOrder(nextOrder);
      setWeights(splitEqually(nextOrder, {}));
      return;
    }
    if (order.includes(deepOptionId)) {
      if (order.length === 1) return;
      const updatedWithLocks = setSlicePercent(deepOptionId, pct, order, weights, locked);
      if (updatedWithLocks) {
        setLockNotice("");
        setWeights(updatedWithLocks);
      } else {
        const updated = setSlicePercent(deepOptionId, pct, order, weights, new Set());
        if (updated) {
          if (locked.size > 0) {
            setLocked(new Set());
            setLockNotice("Unlocked existing slices so the selected percentage could fit.");
          }
          setWeights(updated);
        }
      }
    } else {
      const next = addOptionToSlate(deepOptionId, pct, order, weights, locked);
      if (next.unlockedAll) {
        setLocked(new Set());
        setLockNotice("Unlocked existing slices so the new option could fit in the 100% split.");
      } else {
        setLockNotice("");
      }
      setOrder(next.order);
      setWeights(next.weights);
    }
  };

  const handleSubmit = async () => {
    const percentages = order
      .map((id) => ({ optionId: id, percent: weights[id] ?? 0 }))
      .filter((x) => x.percent > 0);
    if (percentages.reduce((s, x) => s + x.percent, 0) !== 100) return;

    setVoteErr("");
    setVoteTx("");
    setSubmitting(true);
    try {
      const res = await setCaretaker({ percentages });
      setVoteTx(res?.txHash ?? "");
    } catch (err) {
      setVoteErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className="eyebrow">Caretaker Pillar · 1 ERTH / sec · Persons Decide</span>
          <h1 className="page-title">Caretaker Fund</h1>
          <p className="page-lead">
            A permanent public-goods stream steered by one verified human, one anonymous vote. Buying ERTH gains zero weight here, and stake governance cannot reset this slate.
          </p>
        </div>
      </div>

      {/* Featured Hoot Patronage Deep-Link Banner (?option=N) */}
      {deepOption && (
        <section
          className={`card card-pad ${styles.sectionGap}`}
          style={{
            background: "linear-gradient(150deg, #061b0e 0%, #0b1410 60%, #101316 100%)",
            borderColor: "rgba(0, 214, 50, 0.42)",
            color: "#f4f7f5",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ maxWidth: 600 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#34e865", textTransform: "uppercase" }}>
                CARETAKER OPTION #{deepOption.id} · FREE HUMAN PATRONAGE
              </div>
              <h2 style={{ margin: "6px 0 4px", fontSize: 20, color: "#ffffff" }}>
                {splitOptionText(deepOption).title}
              </h2>
              {splitOptionText(deepOption).subtitle && (
                <p style={{ margin: "0 0 6px", fontSize: 13.5, color: "rgba(235, 245, 238, 0.88)" }}>
                  {splitOptionText(deepOption).subtitle}
                </p>
              )}
              <p style={{ margin: 0, fontSize: 13.5, color: "rgba(235, 245, 238, 0.75)" }}>
                Currently receiving <strong>{deepShare}%</strong> of the 1 ERTH/sec stream (~
                {Math.round((86400 * Number(deepShare)) / 100).toLocaleString()} ERTH/day). Backing costs 0 ERTH.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[
                { label: "10%", val: 10 },
                { label: "25%", val: 25 },
                { label: "Split Equal", val: "equal" },
                { label: "100%", val: 100 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="btn"
                  style={{
                    background: "rgba(0, 214, 50, 0.18)",
                    color: "#34e865",
                    border: "1px solid rgba(0, 214, 50, 0.4)",
                    fontWeight: 700,
                  }}
                  onClick={() => handleQuickBackDeep(p.val)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <WalletBanner
        title="Aim your Caretaker split directly from this web app"
        description="Connect Earth Wallet extension to direct 100% of your anonymous human Caretaker vote with a local zero-knowledge proof."
      />

      {/* Interactive 100% Ribbon Split Builder */}
      {options.length > 0 && (
        <section className={`card card-pad ${styles.sectionGap}`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                Interactive Caretaker Split
              </h2>
              <p className="card-subtitle">
                Drag any divider on the bar or adjust below — your split always sums cleanly to 100%.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {order.length > 1 && (
                <button type="button" className="btn btn-secondary" onClick={handleEqual}>
                  Split Equal
                </button>
              )}
              {locked.size > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setLocked(new Set());
                    setLockNotice("");
                  }}
                >
                  Unlock All
                </button>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
              {/* Draggable 100% Ribbon */}
              <div
                ref={ribbonRef}
                style={{
                  position: "relative",
                  height: 30,
                  display: "flex",
                  alignItems: "center",
                  touchAction: "none",
                  userSelect: "none",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    height: 14,
                    borderRadius: 999,
                    overflow: "hidden",
                    display: "flex",
                    gap: 2,
                  }}
                >
                  {order.map((id, idx) => (
                    <div
                      key={id}
                      style={{
                        width: `${weights[id] ?? 0}%`,
                        background: sliceColor(idx),
                        height: "100%",
                      }}
                    />
                  ))}
                </div>
                {order.length >= 2 &&
                  cumulative.slice(0, -1).map((cumPct, bIdx) => (
                    <div
                      key={`rib-${bIdx}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setDraftPercents({});
                        setDraggingBoundary(bIdx);
                      }}
                      style={{
                        position: "absolute",
                        left: `${cumPct}%`,
                        transform: "translateX(-50%)",
                        width: 12,
                        height: 24,
                        borderRadius: 5,
                        background: "#ffffff",
                        border: "1.5px solid rgba(0,0,0,0.3)",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                        cursor: "ew-resize",
                      }}
                      title="Drag to rebalance"
                    />
                  ))}
              </div>

              {/* Lockable Slate Rows */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {order.map((id, idx) => {
                  const opt = optionById.get(id);
                  const pct = weights[id] ?? 0;
                  const isLocked = locked.has(id);
                  return (
                    <div
                      key={id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 12,
                        border: "1px solid var(--border, rgba(128,128,128,0.22))",
                        background: "var(--surface, rgba(128,128,128,0.06))",
                      }}
                    >
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: sliceColor(idx),
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {splitOptionText(opt ?? { id }).title}
                        </div>
                        {splitOptionText(opt ?? { id }).subtitle && (
                          <div style={{ fontSize: 12, opacity: 0.72, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {splitOptionText(opt ?? { id }).subtitle}
                          </div>
                        )}
                      </div>

                      {order.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: "4px 8px", fontSize: 12 }}
                          onClick={() => {
                            setLockNotice("");
                            setLocked((prev) => {
                              const next = new Set(prev);
                              if (next.has(id)) next.delete(id);
                              else next.add(id);
                              return next;
                            });
                          }}
                          title={isLocked ? "Unlock slice" : "Lock slice"}
                        >
                          {isLocked ? "🔒" : "🔓"}
                        </button>
                      )}

                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        {order.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: "3px 8px", fontSize: 13 }}
                            disabled={pct <= 1}
                            onClick={() => {
                              setDraftPercents({});
                              const next = setSlicePercent(id, pct - 1, order, weights, locked);
                              if (next) setWeights(next);
                            }}
                          >
                            −
                          </button>
                        )}
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={draftPercents[id] ?? String(pct)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setDraftPercents((prev) => ({ ...prev, [id]: raw }));
                            if (raw === "") return;
                            const v = Number(raw);
                            if (!Number.isFinite(v) || v < 1) return;
                            const next = setSlicePercent(id, v, order, weights, locked);
                            if (next) setWeights(next);
                          }}
                          onBlur={() => {
                            const raw = draftPercents[id];
                            if (raw !== undefined) {
                              const v = Number(raw);
                              if (raw !== "" && Number.isFinite(v)) {
                                const next = setSlicePercent(id, v, order, weights, locked);
                                if (next) setWeights(next);
                              }
                              setDraftPercents((prev) => {
                                const copy = { ...prev };
                                delete copy[id];
                                return copy;
                              });
                            }
                          }}
                          style={{
                            width: 52,
                            textAlign: "center",
                            fontWeight: 700,
                            fontSize: 13.5,
                            padding: "4px 4px",
                            borderRadius: 8,
                            border: "1px solid var(--border, rgba(128,128,128,0.3))",
                            background: "transparent",
                            color: "inherit",
                          }}
                          aria-label={`Percentage for option ${id}`}
                        />
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>%</span>
                        {order.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: "3px 8px", fontSize: 13 }}
                            disabled={pct >= 99}
                            onClick={() => {
                              setDraftPercents({});
                              const next = setSlicePercent(id, pct + 1, order, weights, locked);
                              if (next) setWeights(next);
                            }}
                          >
                            +
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: "4px 8px", fontSize: 11.5 }}
                        title="Copy Hoot patronage link"
                        onClick={() => {
                          navigator.clipboard?.writeText(`https://erth.network/caretaker-fund?option=${id}`).catch(() => {});
                          setCopiedId(id);
                          setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
                        }}
                      >
                        {copiedId === id ? "Copied" : "Share"}
                      </button>

                      {order.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: "4px 8px", fontSize: 12 }}
                          onClick={() => {
                            const nextLocked = new Set(locked);
                            nextLocked.delete(id);
                            setLocked(nextLocked);
                            const next = removeOptionFromSlate(id, order, weights, nextLocked);
                            setOrder(next.order);
                            setWeights(next.weights);
                          }}
                          aria-label="Remove option"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add another option + Submit */}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                {availableToAdd.length > 0 ? (
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <select
                      className={styles.select}
                      value={addSelectId || String(availableToAdd[0]?.id ?? "")}
                      onChange={(e) => setAddSelectId(e.target.value)}
                      style={{ minWidth: 200 }}
                      aria-label="Add Caretaker option"
                    >
                      {availableToAdd.map((o) => (
                        <option key={o.id} value={String(o.id)}>
                          #{o.id} · {(o.description || o.handler || "Option").slice(0, 48)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        const targetId = Number(addSelectId || availableToAdd[0]?.id);
                        if (!targetId) return;
                        const next = addOptionToSlate(targetId, null, order, weights, locked);
                        if (next.unlockedAll) {
                          setLocked(new Set());
                          setLockNotice("Unlocked existing slices so the new option could fit in the 100% split.");
                        } else {
                          setLockNotice("");
                        }
                        setOrder(next.order);
                        setWeights(next.weights);
                        setAddSelectId("");
                      }}
                    >
                      + Add to Slate
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: 12.5, opacity: 0.7 }}>All active options are in your slate.</span>
                )}

                {connected && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={submitting || !order.length}
                    onClick={handleSubmit}
                  >
                    {submitting ? "Proving Vote…" : "Cast Caretaker Vote (100%)"}
                  </button>
                )}
              </div>
          </div>

          {lockNotice && (
            <div style={{ marginTop: 10, fontSize: 12.5, opacity: 0.78 }}>{lockNotice}</div>
          )}
          {voteErr && (
            <div className="banner-error" style={{ marginTop: 12, marginBottom: 0 }}>
              {voteErr}
            </div>
          )}
          {voteTx && (
            <div style={{ marginTop: 12, fontSize: 13.5 }}>
              Caretaker split submitted!{" "}
              <Link to={`/explorer/tx/${voteTx}`} className="inline-link mono">
                {voteTx.slice(0, 14)}… →
              </Link>
            </div>
          )}
        </section>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Emission Rate</span>
          <span className="stat-value">1 ERTH / sec</span>
          <span className="stat-note">86,400 ERTH / day · fixed constant</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active Caretaker Splits</span>
          <span className="stat-value">{voters != null ? voters.toLocaleString() : "—"}</span>
          <span className="stat-note">
            {humans != null ? `of ${humans.toLocaleString()} registered humans` : "One human, one vote"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Live Options</span>
          <span className="stat-value">{options.length}</span>
          <span className="stat-note">Epoch {view?.epoch ?? "—"}</span>
        </div>
      </div>

      <AllocationSlateTable
        subtitle="Share of the 1 ERTH/sec Caretaker stream by option"
        options={options}
        totalWeight={view?.totalWeight}
        loading={loading}
        loadingLabel="Loading Caretaker options…"
      />
    </div>
  );
}
