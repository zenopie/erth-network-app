import { getOr } from "./rest";
import { b64ToHex } from "./bytes";

/**
 * x/shielded — the note pool (read-only public aggregates).
 *
 * Nothing here takes an owner: the chain deliberately has no "my notes" query.
 * This interface reads only the public boundary: tree size/root, admitted
 * assets, and per-asset turnstiles (`in - out = held`).
 */

/** Note tree: notes ever appended, current root, and the newest usable anchor. */
export async function tree() {
  const data = await getOr("/earth/shielded/v1/tree", null);
  if (!data) return null;
  return {
    size: Number(data.tree_size ?? 0),
    root: data.root ?? "",
    anchor: data.anchor
      ? {
          root: b64ToHex(data.anchor.root),
          height: Number(data.anchor.height ?? 0),
          time: Number(data.anchor.time ?? 0),
          treeSize: Number(data.anchor.tree_size ?? 0),
        }
      : null,
  };
}

/** Denoms admitted to the pool, with their in-circuit asset ids (hex). */
export async function assets() {
  const data = await getOr("/earth/shielded/v1/assets?pagination.limit=200", null);
  if (!data) return null;
  return (data.assets ?? []).map((a) => ({
    denom: a.denom ?? "",
    assetId: b64ToHex(a.asset_id),
  }));
}

/**
 * Per-denom turnstiles: { denom, in, out, held } in base units as strings,
 * `held = in - out` being what the pool holds of it right now.
 */
export async function turnstiles() {
  const data = await getOr("/earth/shielded/v1/turnstiles?pagination.limit=200", null);
  if (!data) return null;
  return (data.turnstiles ?? []).map((t) => {
    let held = "0";
    try {
      held = (BigInt(t.in ?? "0") - BigInt(t.out ?? "0")).toString();
    } catch {
      /* leave 0 */
    }
    return { denom: t.denom ?? "", in: t.in ?? "0", out: t.out ?? "0", held };
  });
}

/** Pool params: minimum private-tx fee (uerth) and the note root window. */
export async function params() {
  const data = await getOr("/earth/shielded/v1/params", null);
  const p = data?.params;
  if (!p) return null;
  return {
    minFee: p.min_fee ?? "0",
    rootWindowSeconds: Number(p.root_window_seconds ?? 0),
  };
}
