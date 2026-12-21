import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [installed, setInstalled] = useState(
    () => typeof window !== "undefined" && Boolean(window.earth?.isEarthWallet),
  );
  const [account, setAccount] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [lastTx, setLastTx] = useState(null);

  const checkExisting = useCallback(async () => {
    if (typeof window === "undefined" || !window.earth?.isEarthWallet) return;
    setInstalled(true);
    try {
      const existing = await window.earth.getAccount();
      if (existing) setAccount(existing);
    } catch {
      // Wallet locked or not connected yet
    }
  }, []);

  useEffect(() => {
    void checkExisting();
    const onInit = () => {
      setInstalled(true);
      void checkExisting();
    };
    window.addEventListener("earth#initialized", onInit);
    return () => window.removeEventListener("earth#initialized", onInit);
  }, [checkExisting]);

  useEffect(() => {
    if (!installed || !window.earth?.on) return undefined;
    const onAccountsChanged = (next) => setAccount(next ?? null);
    const onBalancesChanged = (bal) => {
      setAccount((prev) =>
        prev
          ? {
              ...prev,
              publicBalances: bal.publicBalances ?? prev.publicBalances,
              shieldedBalances: bal.shieldedBalances ?? prev.shieldedBalances,
              handle: bal.handle ?? prev.handle,
            }
          : prev,
      );
    };
    window.earth.on("accountsChanged", onAccountsChanged);
    window.earth.on("balancesChanged", onBalancesChanged);
    return () => {
      window.earth.off("accountsChanged", onAccountsChanged);
      window.earth.off("balancesChanged", onBalancesChanged);
    };
  }, [installed]);

  const connect = useCallback(async (options) => {
    setError("");
    if (!window.earth?.isEarthWallet) {
      setError("Earth Wallet browser extension not detected.");
      return null;
    }
    setConnecting(true);
    try {
      const acc = await window.earth.connect(options);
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
      if (window.earth?.disconnect) await window.earth.disconnect();
    } finally {
      setAccount(null);
    }
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!window.earth?.getBalances) return null;
    try {
      const acc = await window.earth.getBalances();
      if (acc) setAccount(acc);
      return acc;
    } catch {
      return null;
    }
  }, []);

  const sync = useCallback(async () => {
    if (!window.earth?.sync) return null;
    setError("");
    setSyncing(true);
    try {
      const acc = await window.earth.sync();
      if (acc) setAccount(acc);
      return acc;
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
      if (!window.earth?.isEarthWallet) {
        throw new Error("Install and unlock Earth Wallet browser extension first.");
      }
      if (!account) {
        const acc = await connect();
        if (!acc) throw new Error("Wallet connection cancelled.");
      }
      const res = await window.earth.request(method, params);
      setLastTx({ method, txHash: res?.txHash ?? "", timestamp: Date.now() });
      void refreshBalances();
      return res;
    },
    [account, connect, refreshBalances],
  );

  const getViewingKeys = useCallback(async () => {
    if (!window.earth?.getViewingKeys) return null;
    return window.earth.getViewingKeys();
  }, []);

  const verifyPaymentDisclosure = useCallback(async (disclosure) => {
    if (!window.earth?.verifyPaymentDisclosure) {
      throw new Error("Earth Wallet extension does not support payment disclosure verification.");
    }
    return window.earth.verifyPaymentDisclosure(disclosure);
  }, []);

  const value = {
    installed,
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
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useEarthWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useEarthWallet must be used inside WalletProvider");
  return ctx;
}
