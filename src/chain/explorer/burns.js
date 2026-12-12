import { getOr, rpcOrNull } from "../rest";
import { routeHeight } from "./routes";

/**
 * Human labels for the burn sources x/earth records under.
 */
const BURN_SOURCES = {
  gas_fees: {
    label: "Gas fees",
    note:
      "Half of every block's gas is destroyed; the rest goes to validators. Private " +
      "transactions pay from a shielded note into the same fee collector, so their fees " +
      "are halved and burned the same way.",
  },
  swap_fee: {
    label: "Swap fees",
    note: "Half of each dex swap fee. The other half stays in the pool for its liquidity providers.",
  },
  pol_retire: {
    label: "Protocol liquidity",
    note: "The chain's own liquidity, retired on a straight line and destroyed rather than withdrawn.",
  },
  anml_buyback: {
    label: "ANML buyback",
    note: "ANML bought with the individual pillar's emission and burned.",
  },
  allocation: {
    label: "Allocation",
    note: "Rewards an option earned but nobody claimed, plus the fee for opening one.",
  },
  wasm: {
    label: "Contracts",
    note: "Coins a CosmWasm contract destroyed out of its own balance.",
  },
  dex_residue: {
    label: "Pool residue",
    note: "What a liquidity pool still held when its last share was withdrawn.",
  },
};

export const burnSourceLabel = (source) => BURN_SOURCES[source]?.label ?? source;
export const burnSourceNote = (source) => BURN_SOURCES[source]?.note ?? "";

/** Everything the chain has destroyed, by mechanism and in total. */
export async function burns() {
  const data = await getOr("/earth/earth/v1/burns", { by_source: [], total: [] });
  const coins = (list) =>
    (list ?? []).map((c) => ({ denom: c.denom, amount: c.amount ?? "0" }));
  return {
    bySource: (data.by_source ?? []).map((b) => ({
      source: b.source ?? "",
      amount: coins(b.amount),
    })),
    total: coins(data.total),
  };
}

/** "277uanml,23983639uerth" -> [{denom, amount}]. */
function parseCoins(s) {
  if (!s) return [];
  return s
    .split(",")
    .map((part) => part.trim().match(/^(\d+)(.+)$/))
    .filter(Boolean)
    .map((m) => ({ denom: m[2], amount: m[1] }));
}

function addCoins(into, coins) {
  for (const c of coins) into[c.denom] = (into[c.denom] ?? 0) + Number(c.amount);
  return into;
}

const attrs = (ev) =>
  Object.fromEntries((ev.attributes ?? []).map((a) => [a.key, a.value]));

/** What one block created and destroyed, from CometBFT `/block_results`. */
export async function blockFlows(height) {
  const h = routeHeight(height);
  if (!h) return null;
  const data = await rpcOrNull(`/block_results?height=${encodeURIComponent(h)}`);
  if (!data?.result) return null;

  const minted = {};
  const burned = {};
  const bySource = {};

  const isShare = (denom) => denom.startsWith("dexlp/");
  const real = (coins) => coins.filter((c) => !isShare(c.denom));

  const takeBurn = (coins) => addCoins(burned, real(coins));
  const label = (coins, source) => {
    const r = real(coins);
    if (r.length) bySource[source] = addCoins(bySource[source] ?? {}, r);
  };

  for (const ev of data.result.finalize_block_events ?? []) {
    const a = attrs(ev);
    switch (ev.type) {
      case "coinbase":
        addCoins(minted, parseCoins(a.amount));
        break;
      case "burn":
        takeBurn(parseCoins(a.amount));
        break;
      case "burn_pol":
        label([...parseCoins(a.burned_erth), ...parseCoins(a.burned_token)], "pol_retire");
        break;
      case "gas_fees_split":
        label(parseCoins(a.burned), "gas_fees");
        break;
      case "anml_buyback_burn":
        label(parseCoins(a.burned ?? a.amount), "anml_buyback");
        break;
      default:
        break;
    }
  }

  for (const tx of data.result.txs_results ?? []) {
    for (const ev of tx.events ?? []) {
      const a = attrs(ev);
      if (ev.type === "burn") takeBurn(parseCoins(a.amount));
      else if (ev.type === "swap") label(parseCoins(a.erth_burned), "swap_fee");
    }
  }

  const toList = (m) =>
    Object.entries(m)
      .map(([denom, amount]) => ({ denom, amount: String(amount) }))
      .sort((x, y) => x.denom.localeCompare(y.denom));

  return {
    minted: toList(minted),
    burned: toList(burned),
    bySource: Object.entries(bySource)
      .map(([source, m]) => ({ source, amount: toList(m) }))
      .sort((a, b) => a.source.localeCompare(b.source)),
  };
}

/** Total supply of a denom as it stood at a past height via RPC abci_query. */
export async function supplyAtHeight(denom, height) {
  const bytes = new TextEncoder().encode(denom);
  if (bytes.length > 127) return null;
  const req = [0x0a, bytes.length, ...bytes];
  const hex = req.map((b) => b.toString(16).padStart(2, "0")).join("");

  const data = await rpcOrNull(
    `/abci_query?path=%22/cosmos.bank.v1beta1.Query/SupplyOf%22&data=0x${hex}&height=${height}`,
  );
  const res = data?.result?.response;
  if (!res || Number(res.code ?? 0) !== 0 || !res.value) return null;

  const raw = atob(res.value);
  const buf = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  if (buf[0] !== 0x0a) return null;
  const coin = buf.subarray(2, 2 + buf[1]);

  let i = 0;
  let amount = null;
  while (i + 1 < coin.length) {
    const tag = coin[i];
    const len = coin[i + 1];
    const val = String.fromCharCode(...coin.subarray(i + 2, i + 2 + len));
    if (tag === 0x12) amount = val;
    i += 2 + len;
  }
  return amount;
}
