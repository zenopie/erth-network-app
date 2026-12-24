import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { UANML, UERTH } from "../chain/config";

const WalletContext = createContext(null);

function normalizeBalancesMap(primary, fallback) {
  const out = {};
  for (const src of [fallback, primary]) {
    if (src && typeof src === "object") {
      for (const [k, v] of Object.entries(src)) {
        if (v !== undefined && v !== null && v !== "") {
          out[k] = String(v);
        }
      }
    }
  }
  return out;
}

export function normalizeEarthAccount(raw, prev = null) {
  if (!raw || typeof raw !== "object") return null;

  const shieldedBalances = normalizeBalancesMap(
    raw.shieldedBalances ?? raw.balances?.shielded,
    prev?.shieldedBalances,
  );
  if (raw.shieldedErthUerth !== undefined && raw.shieldedErthUerth !== null && raw.shieldedErthUerth !== "") {
    if (raw.shieldedBalances?.[UERTH] === undefined && raw.balances?.shielded?.[UERTH] === undefined) {
      shieldedBalances[UERTH] = String(raw.shieldedErthUerth);
    }
  }
  if (raw.shieldedAnmlUanml !== undefined && raw.shieldedAnmlUanml !== null && raw.shieldedAnmlUanml !== "") {
    if (raw.shieldedBalances?.[UANML] === undefined && raw.balances?.shielded?.[UANML] === undefined) {
      shieldedBalances[UANML] = String(raw.shieldedAnmlUanml);
    }
  }

  const publicBalances = normalizeBalancesMap(
    raw.publicBalances ?? raw.balances?.public,
    prev?.publicBalances,
  );

  const isRegistered = Boolean(raw.isRegistered ?? raw.registered ?? prev?.isRegistered);
  const fullViewingKey = raw.fullViewingKey ?? raw.fvk ?? prev?.fullViewingKey;
  const incomingViewingKey = raw.incomingViewingKey ?? raw.ivk ?? prev?.incomingViewingKey;
  const outgoingViewingKey = raw.outgoingViewingKey ?? raw.ovk ?? prev?.outgoingViewingKey;

  return {
    ...(prev ?? {}),
    ...raw,
    name: raw.name ?? prev?.name ?? "Earth Wallet",
    address: raw.address ?? prev?.address ?? "",
    shieldedAddress: raw.shieldedAddress ?? prev?.shieldedAddress ?? "",
    handle: raw.handle ?? prev?.handle ?? "",
    isRegistered,
    registered: isRegistered,
    publicBalances,
    shieldedBalances,
    shieldedErthUerth: shieldedBalances[UERTH] ?? String(raw.shieldedErthUerth ?? "0"),
    shieldedAnmlUanml: shieldedBalances[UANML] ?? String(raw.shieldedAnmlUanml ?? "0"),
    ...(fullViewingKey ? { fullViewingKey, fvk: fullViewingKey } : {}),
    ...(incomingViewingKey ? { incomingViewingKey, ivk: incomingViewingKey } : {}),
    ...(outgoingViewingKey ? { outgoingViewingKey, ovk: outgoingViewingKey } : {}),
  };
}

export function normalizeViewingKeys(raw) {
  if (!raw || typeof raw !== "object") return null;
  const fullViewingKey = raw.fullViewingKey ?? raw.fvk;
  const incomingViewingKey = raw.incomingViewingKey ?? raw.ivk;
  const outgoingViewingKey = raw.outgoingViewingKey ?? raw.ovk;
  return {
    ...raw,
    ...(fullViewingKey ? { fullViewingKey, fvk: fullViewingKey } : {}),
    ...(incomingViewingKey ? { incomingViewingKey, ivk: incomingViewingKey } : {}),
    ...(outgoingViewingKey ? { outgoingViewingKey, ovk: outgoingViewingKey } : {}),
  };
}

function isMethodSupported(provider, method) {
  if (!provider?.isEarthWallet) return false;
  if (typeof provider[method] === "function") return true;
  if (!provider.isInWalletBrowser && typeof provider.request === "function") return true;
  return false;
}

export function WalletProvider({ children }) {
  const [installed, setInstalled] = useState(
    () => typeof window !== "undefined" && Boolean(window.earth?.isEarthWallet),
  );
  const [isInWalletBrowser, setIsInWalletBrowser] = useState(
    () => typeof window !== "undefined" && Boolean(window.earth?.isInWalletBrowser),
  );
  const [account, setAccount] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [lastTx, setLastTx] = useState(null);

  const checkExisting = useCallback(async () => {
    if (typeof window === "undefined" || !window.earth?.isEarthWallet) return;
    setInstalled(true);
    setIsInWalletBrowser(Boolean(window.earth.isInWalletBrowser));
    try {
      if (typeof window.earth.getAccount === "function") {
        const existing = await window.earth.getAccount();
        if (existing) setAccount((prev) => normalizeEarthAccount(existing, prev));
      }
    } catch {
      // Wallet locked or not connected yet
    }
  }, []);

  useEffect(() => {
    void checkExisting();
    const onInit = () => {
      setInstalled(true);
      setIsInWalletBrowser(Boolean(window.earth?.isInWalletBrowser));
      void checkExisting();
    };
    window.addEventListener("earth#initialized", onInit);
    return () => window.removeEventListener("earth#initialized", onInit);
  }, [checkExisting]);

  useEffect(() => {
    if (!installed || !window.earth?.on) return undefined;
    const onAccountsChanged = (next) => setAccount(next ? normalizeEarthAccount(next) : null);
    const onBalancesChanged = (bal) => {
      if (!bal || typeof bal !== "object") return;
      setAccount((prev) => (prev ? normalizeEarthAccount(bal, prev) : prev));
    };
    window.earth.on("accountsChanged", onAccountsChanged);
    window.earth.on("balancesChanged", onBalancesChanged);
    return () => {
      window.earth.off?.("accountsChanged", onAccountsChanged);
      window.earth.off?.("balancesChanged", onBalancesChanged);
    };
  }, [installed]);

  const connect = useCallback(async (options) => {
    setError("");
    if (!window.earth?.isEarthWallet) {
      setError("Earth Wallet not detected.");
      return null;
    }
    setConnecting(true);
    try {
      const raw = await window.earth.connect(options);
      const acc = normalizeEarthAccount(raw);
      setAccount(acc);
      return acc;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setError("");
    try {
      if (typeof window.earth?.disconnect === "function") await window.earth.disconnect();
    } finally {
      setAccount(null);
    }
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!window.earth?.isEarthWallet) return null;
    try {
      const raw =
        typeof window.earth.getBalances === "function"
          ? await window.earth.getBalances()
          : typeof window.earth.getAccount === "function"
            ? await window.earth.getAccount()
            : null;
      if (raw) {
        const normalized = normalizeEarthAccount(raw);
        setAccount((prev) => normalizeEarthAccount(raw, prev));
        return normalized;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const sync = useCallback(async () => {
    if (!window.earth?.isEarthWallet) return null;
    setError("");
    setSyncing(true);
    try {
      const raw =
        typeof window.earth.sync === "function"
          ? await window.earth.sync()
          : typeof window.earth.getBalances === "function"
            ? await window.earth.getBalances()
            : typeof window.earth.getAccount === "function"
              ? await window.earth.getAccount()
              : null;
      if (raw) {
        const normalized = normalizeEarthAccount(raw);
        setAccount((prev) => normalizeEarthAccount(raw, prev));
        return normalized;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setSyncing(false);
    }
  }, []);

  const runAction = useCallback(
    async (method, params) => {
      setError("");
      const provider = window.earth;
      if (!provider?.isEarthWallet) {
        throw new Error("Install and unlock Earth Wallet first.");
      }
      if (!isMethodSupported(provider, method)) {
        throw new Error(
          `Action "${method}" is not supported inside Earth Wallet's mobile browser. Please perform it in the native Earth Wallet app or use the desktop browser extension.`,
        );
      }
      if (!account) {
        const acc = await connect();
        if (!acc) throw new Error("Wallet connection cancelled.");
      }
      const res =
        typeof provider[method] === "function"
          ? await provider[method](params)
          : await provider.request(method, params);
      setLastTx({ method, txHash: res?.txHash ?? "", timestamp: Date.now() });
      void refreshBalances();
      return res;
    },
    [account, connect, refreshBalances],
  );

  const getViewingKeys = useCallback(async () => {
    if (typeof window.earth?.getViewingKeys !== "function") return null;
    const raw = await window.earth.getViewingKeys();
    return normalizeViewingKeys(raw);
  }, []);

  const verifyPaymentDisclosure = useCallback(async (disclosure) => {
    if (typeof window.earth?.verifyPaymentDisclosure !== "function") {
      return null;
    }
    return window.earth.verifyPaymentDisclosure(disclosure);
  }, []);

  const supportsMethod = useCallback((method) => isMethodSupported(window.earth, method), []);

  const value = {
    installed,
    isInWalletBrowser,
    connected: Boolean(account),
    account,
    connecting,
    syncing,
    error,
    setError,
    lastTx,
    connect,
    disconnect,
    refreshBalances,
    sync,
    getViewingKeys,
    verifyPaymentDisclosure,
    supportsMethod,
    send: (params) => runAction("send", params),
    shield: (params) => runAction("shield", params),
    swap: (params) => runAction("swap", params),
    addLiquidity: (params) => runAction("addLiquidity", params),
    removeLiquidity: (params) => runAction("removeLiquidity", params),
    claimAnml: (params) => runAction("claimAnml", params),
    setCaretaker: (params) => runAction("setCaretaker", params),
    voteProposal: (params) => runAction("voteProposal", params),
    bindHandle: (params) => runAction("bindHandle", params),
    executeContract: (params) => runAction("executeContract", params),
    executeContractPrivate: (params) => runAction("executeContractPrivate", params),
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useEarthWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useEarthWallet must be used inside WalletProvider");
  return ctx;
}
