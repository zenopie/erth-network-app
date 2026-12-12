import { fromBase64, toBech32 } from "@cosmjs/encoding";
import { sha256 } from "@noble/hashes/sha2.js";
import { ADDRESS_PREFIX } from "../config";
import { getAllPages, getOr } from "../rest";

/**
 * Maps a bech32 consensus address (`earthvalcons…`) to a validator moniker.
 */
export async function proposerMonikers() {
  const [set, staking] = await Promise.all([
    getOr("/cosmos/base/tendermint/v1beta1/validatorsets/latest?pagination.limit=200", null),
    getAllPages("/cosmos/staking/v1beta1/validators", "validators"),
  ]);

  const monikerByPubkey = new Map(
    (staking?.items ?? []).map((v) => [v.consensus_pubkey?.key, v.description?.moniker ?? ""]),
  );
  return Object.fromEntries(
    (set?.validators ?? [])
      .map((v) => [v.address, monikerByPubkey.get(v.pub_key?.key) ?? ""])
      .filter(([, moniker]) => moniker),
  );
}

/**
 * A validator's consensus address, derived from its ed25519 consensus pubkey:
 * bech32(prefix + "valcons", sha256(pubkey)[:20]).
 */
function consensusAddress(pubkeyBase64) {
  const digest = sha256(fromBase64(pubkeyBase64));
  return toBech32(`${ADDRESS_PREFIX}valcons`, digest.slice(0, 20));
}

/** Slashing parameters: the uptime window and its penalties. */
export async function slashingParams() {
  const data = await getOr("/cosmos/slashing/v1beta1/params", null);
  const p = data?.params;
  return {
    signedBlocksWindow: Number(p?.signed_blocks_window ?? 0),
    minSignedPerWindow: Number(p?.min_signed_per_window ?? 0),
    downtimeJailDuration: p?.downtime_jail_duration ?? "",
    slashFractionDoubleSign: Number(p?.slash_fraction_double_sign ?? 0),
    slashFractionDowntime: Number(p?.slash_fraction_downtime ?? 0),
  };
}

/**
 * Every validator with its stake, commission and uptime, ranked by voting power.
 */
export async function validators() {
  const [staking, { signing, params }] = await Promise.all([
    getAllPages("/cosmos/staking/v1beta1/validators", "validators"),
    signingContext(),
  ]);
  const rows = validatorRows(staking?.items ?? [], { signing, params });
  return { ...rows, partial: Boolean(staking?.partial || signing?.partial) };
}

/**
 * What uptime is computed from: every signing record ({ info, partial }, every
 * page) and the slashing params.
 */
export async function signingContext() {
  const [all, params] = await Promise.all([
    getAllPages("/cosmos/slashing/v1beta1/signing_infos", "info"),
    slashingParams(),
  ]);
  return { signing: all ? { info: all.items, partial: all.partial } : null, params };
}

/**
 * x/staking validators (LCD JSON) as ranked rows with voting power and
 * uptime: { params, totalBonded, validators }.
 */
export function validatorRows(stakingValidators, { signing, params }) {
  const signingByCons = new Map(
    (signing?.info ?? []).map((s) => [
      s.address,
      {
        missedBlocks: Number(s.missed_blocks_counter ?? 0),
        startHeight: Number(s.start_height ?? 0),
        tombstoned: Boolean(s.tombstoned),
        jailedUntil: s.jailed_until,
      },
    ]),
  );

  const list = stakingValidators.map((v) => {
    const consAddress = v.consensus_pubkey?.key ? consensusAddress(v.consensus_pubkey.key) : "";
    const info = signingByCons.get(consAddress) ?? null;
    const window = params.signedBlocksWindow;
    const jailed = Boolean(v.jailed);
    const tombstoned = info?.tombstoned ?? false;
    // x/slashing zeroes missed_blocks_counter on jailing; report unknown instead of 100%.
    const uptime =
      info && window > 0 && !jailed && !tombstoned
        ? Math.max(0, Math.min(100, ((window - info.missedBlocks) / window) * 100))
        : null;

    return {
      operator: v.operator_address,
      moniker: v.description?.moniker ?? "",
      details: v.description?.details ?? "",
      website: v.description?.website ?? "",
      consAddress,
      tokens: v.tokens ?? "0",
      status: v.status ?? "",
      bonded: v.status === "BOND_STATUS_BONDED",
      jailed,
      commission: Number(v.commission?.commission_rates?.rate ?? 0),
      maxCommission: Number(v.commission?.commission_rates?.max_rate ?? 0),
      uptime,
      missedBlocks: info?.missedBlocks ?? null,
      tombstoned,
      jailedUntil: info?.jailedUntil ?? null,
    };
  });

  const totalBonded = list.reduce((s, v) => s + (v.bonded ? Number(v.tokens) : 0), 0);
  return {
    params,
    totalBonded,
    validators: list
      .map((v) => ({
        ...v,
        votingPower: totalBonded > 0 && v.bonded ? (Number(v.tokens) / totalBonded) * 100 : 0,
      }))
      .sort((a, b) => Number(b.tokens) - Number(a.tokens)),
  };
}
