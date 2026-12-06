import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as explorer from "../chain/explorer";
import { CheckIcon, CopyIcon, SearchIcon } from "./Icons";
import styles from "./ExplorerBits.module.css";

export const short = (s, head = 10, tail = 6) => {
  if (!s) return "";
  if (s.length <= head + tail + 1) return s;
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
};

export function timeAgo(iso) {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "just now";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function formatDateTime(unixOrIso) {
  if (!unixOrIso) return "—";
  const d = typeof unixOrIso === "number" ? new Date(unixOrIso * 1000) : new Date(unixOrIso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CopyButton({ value, label = "Copy" }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <button type="button" className={styles.copyBtn} onClick={onCopy} title={label}>
      {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export const Row = ({ label, children }) => (
  <div className="kv-row">
    <span className="kv-label">{label}</span>
    <span className="kv-value">{children}</span>
  </div>
);

export function SearchBar({ onError }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();

  const submit = (e) => {
    e.preventDefault();
    const target = explorer.classifySearch(q);
    if (!target) {
      onError?.("Enter a block height, 64-character transaction hash, or earth1… address.");
      return;
    }
    onError?.("");
    if (target.kind === "block") navigate(`/explorer/block/${target.value}`);
    else if (target.kind === "tx") navigate(`/explorer/tx/${target.value}`);
    else navigate(`/explorer/account/${target.value}`);
  };

  return (
    <form className={styles.searchForm} onSubmit={submit}>
      <SearchIcon size={16} className={styles.searchIcon} />
      <input
        className={styles.searchInput}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Block height, tx hash, or earth1… address"
        aria-label="Search explorer"
      />
      <button type="submit" className={styles.searchBtn}>
        Search
      </button>
    </form>
  );
}
