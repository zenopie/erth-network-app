import { getOr, seg, text as str } from "../rest";
import { BLOCKCHAIN_RANGE_LIMIT, blockMetas, recentBlocks } from "./blocks";
import { routeHeight, routeTxHash } from "./routes";

/**
 * Transactions matching a CometBFT query string, newest first.
 * The LCD returns two parallel arrays: `txs` (decoded bodies) and
 * `tx_responses` (execution results); they are zipped here.
 */
async function searchTxs(query, limit = 20) {
  const path =
    `/cosmos/tx/v1beta1/txs?query=${encodeURIComponent(query)}` +
    `&order_by=ORDER_BY_DESC&limit=${limit}`;
  const data = await getOr(path, null);
  if (!data) return [];
  return (data.tx_responses ?? []).map((res, i) => toTx(res, data.txs?.[i]));
}

/**
 * How far back the overview looks for transactions, and how many block
 * searches one load may make. A chain-wide "newest first" search
 * (`tx.height>0`) is refused on public RPC/LCD; the list is built instead from
 * block metas (`num_txs`) and one `tx.height=N` search per block that has
 * transactions, caching complete blocks across refreshes.
 */
export const RECENT_TX_WINDOW = 60;
const RECENT_TX_SEARCHES = 5;
const TX_CACHE_MAX = 256;
const TXS_PER_BLOCK = 50; // the public LCD's largest search page

// Height -> its transactions, only once the search returned all of them
// (the tx index can lag a block that is already in the block store).
const txsByHeight = new Map();

function cacheTxs(height, txs) {
  txsByHeight.delete(height);
  txsByHeight.set(height, txs);
  while (txsByHeight.size > TX_CACHE_MAX) {
    txsByHeight.delete(txsByHeight.keys().next().value);
  }
}

/**
 * Chain-wide recent transactions, newest first: { txs, blocks }.
 */
export async function recentTxs(limit = 10, recent = null) {
  const blocks = (recent ?? (await recentBlocks(BLOCKCHAIN_RANGE_LIMIT)))
    .map((b) => ({ height: b.height, txCount: b.txCount }))
    .filter((b) => b.height > 0)
    .sort((a, b) => b.height - a.height);
  if (!blocks.length) return { txs: [], blocks: 0 };
  const tip = blocks[0].height;
  const seen = () => blocks.reduce((n, b) => n + b.txCount, 0);

  let low = blocks[blocks.length - 1].height;
  while (seen() < limit && low > 1 && tip - low + 1 < RECENT_TX_WINDOW) {
    const max = low - 1;
    const min = Math.max(1, max - BLOCKCHAIN_RANGE_LIMIT + 1, tip - RECENT_TX_WINDOW + 1);
    const metas = await blockMetas(min, max);
    if (!metas?.length) break;
    const older = metas.filter((m) => m.height >= min && m.height <= max);
    if (!older.length) break;
    blocks.push(...older.sort((a, b) => b.height - a.height));
    low = Math.min(...older.map((m) => m.height));
  }

  const out = [];
  let searches = 0;
  for (const b of blocks) {
    if (out.length >= limit) break;
    if (b.txCount <= 0) continue;
    let txs = txsByHeight.get(b.height);
    if (!txs) {
      if (searches >= RECENT_TX_SEARCHES) break;
      searches++;
      const want = Math.min(b.txCount, TXS_PER_BLOCK);
      txs = await searchTxs(`tx.height=${b.height}`, TXS_PER_BLOCK);
      if (txs.length >= want) cacheTxs(b.height, txs);
    }
    out.push(...txs);
  }
  return { txs: out.slice(0, limit), blocks: tip - low + 1 };
}

/** Transactions included in a single block. */
export const txsAtHeight = (height, limit = TXS_PER_BLOCK) => {
  const h = routeHeight(height);
  return h ? searchTxs(`tx.height=${h}`, limit) : Promise.resolve([]);
};

// No transactions by address. The public LCD serves only `tx.height=N`
// searches: address event searches scan whole history on the validator and are
// not indexed. An address page shows balances and state; a tx is found by its
// hash or its block.

/** A single transaction by hash, or null if not found/not indexed. */
export async function txByHash(hash) {
  const h = routeTxHash(hash);
  if (!h) return null;
  const data = await getOr(seg`/cosmos/tx/v1beta1/txs/${h}`, null);
  return data?.tx_response ? toTx(data.tx_response, data.tx) : null;
}

function toTx(res, body) {
  const messages = Array.isArray(body?.body?.messages) ? body.body.messages : [];
  return {
    hash: str(res.txhash),
    height: Number(res.height),
    success: Number(res.code) === 0,
    code: Number(res.code),
    rawLog: str(res.raw_log),
    gasUsed: Number(res.gas_used ?? 0),
    gasWanted: Number(res.gas_wanted ?? 0),
    timestamp: str(res.timestamp),
    memo: str(body?.body?.memo),
    fee: body?.auth_info?.fee?.amount ?? [],
    messages,
    types: messages.map((m) => str(m?.["@type"]).split(".").pop()).filter(Boolean),
    events: res.events ?? [],
  };
}
