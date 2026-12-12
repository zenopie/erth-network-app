import { toBech32 } from "@cosmjs/encoding";
import { b64ToHex } from "../bytes";
import { ADDRESS_PREFIX } from "../config";
import { get, getOr, rpcOrNull, seg } from "../rest";
import { routeHeight } from "./routes";

/**
 * CometBFT refuses more than 20 block metas per /blockchain call and silently
 * clamps the range, so asking for more returns fewer than requested rather than
 * erroring.
 */
export const BLOCKCHAIN_RANGE_LIMIT = 20;

/** Chain id and latest height/time. */
export async function status() {
  const data = await get("/cosmos/base/tendermint/v1beta1/blocks/latest");
  const h = data.sdk_block?.header ?? data.block.header;
  return {
    chainId: h.chain_id,
    height: Number(h.height),
    time: h.time,
  };
}

function toBlock(data) {
  const h = data.sdk_block?.header ?? data.block.header;
  return {
    height: Number(h.height),
    time: h.time,
    chainId: h.chain_id,
    proposer: h.proposer_address,
    hash: b64ToHex(data.block_id?.hash).toUpperCase(),
    txCount: (data.block?.data?.txs ?? []).length,
  };
}

/** The most recent block. */
export async function latestBlock() {
  return toBlock(await get("/cosmos/base/tendermint/v1beta1/blocks/latest"));
}

/** A block by height, or null if it does not exist. */
export async function block(height) {
  const h = routeHeight(height);
  if (!h) return null;
  const data = await getOr(seg`/cosmos/base/tendermint/v1beta1/blocks/${h}`, null);
  return data ? toBlock(data) : null;
}

/**
 * The `count` most recent blocks, newest first.
 *
 * Served by CometBFT's `/blockchain?minHeight=&maxHeight=` range query — one
 * request for the whole page. Falls back to per-height LCD reads when the RPC
 * is not configured or not reachable.
 */
export async function recentBlocks(count = 12) {
  const capped = Math.min(count, BLOCKCHAIN_RANGE_LIMIT);
  return (await blockRange(capped)) ?? (await recentBlocksViaLcd(capped));
}

/** One range request, newest first, or null when the RPC cannot serve it. */
async function blockRange(count) {
  const tip = await latestBlock().catch(() => null);
  if (!tip) return null;
  const min = Math.max(1, tip.height - count + 1);
  const data = await rpcOrNull(`/blockchain?minHeight=${min}&maxHeight=${tip.height}`);
  const metas = data?.result?.block_metas;
  if (!Array.isArray(metas)) return null;

  return metas
    .map((m) => ({
      height: Number(m.header?.height ?? 0),
      time: m.header?.time ?? "",
      chainId: m.header?.chain_id ?? "",
      // The RPC gives the proposer as hex where sdk_block gives bech32.
      // Converted here so both paths key the moniker lookup identically.
      proposer: valconsFromHex(m.header?.proposer_address ?? ""),
      // Already hex over RPC, unlike the LCD's base64.
      hash: m.block_id?.hash ?? "",
      txCount: Number(m.num_txs ?? 0),
    }))
    .sort((a, b) => b.height - a.height);
}

async function recentBlocksViaLcd(count) {
  const tip = await latestBlock();
  const heights = [];
  for (let h = tip.height; h > Math.max(0, tip.height - count); h--) heights.push(h);
  const blocks = await Promise.all(heights.map((h) => (h === tip.height ? tip : block(h))));
  return blocks.filter(Boolean);
}

/** Block metas in [min, max] over RPC (at most 20), or null. */
export async function blockMetas(min, max) {
  const data = await rpcOrNull(`/blockchain?minHeight=${min}&maxHeight=${max}`);
  const metas = data?.result?.block_metas;
  if (!Array.isArray(metas)) return null;
  return metas.map((m) => ({
    height: Number(m.header?.height ?? 0),
    txCount: Number(m.num_txs ?? 0),
  }));
}

/**
 * Bech32 valcons address from CometBFT's hex consensus address. Both encodings
 * have to produce the same string or the proposer moniker comes back empty.
 */
export function valconsFromHex(hex) {
  if (!/^[0-9a-fA-F]{40}$/.test(hex)) return hex;
  const bytes = new Uint8Array(20);
  for (let i = 0; i < 20; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return toBech32(`${ADDRESS_PREFIX}valcons`, bytes);
}
