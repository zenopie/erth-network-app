import { fromBech32, toBech32 } from "@cosmjs/encoding";
import { getOr, seg } from "./rest";
import { ADDRESS_PREFIX, UERTH } from "./config";

/**
 * Native x/staking + x/distribution (read-only).
 *
 * On this chain the x/shielded module is the only delegator besides
 * validators' own operators. Private staking state is read via
 * ./shieldedStaking.js.
 */

/** Total uerth bonded network-wide. */
export async function totalBonded() {
  const data = await getOr("/cosmos/staking/v1beta1/pool", null);
  return data?.pool?.bonded_tokens ?? null;
}

/** Unbonding period in days, read from chain params (cosmos default is 21). */
export async function unbondingDays() {
  const data = await getOr("/cosmos/staking/v1beta1/params", null);
  const seconds = parseInt(data?.params?.unbonding_time ?? "", 10);
  return Number.isFinite(seconds) ? Math.round(seconds / 86400) : 21;
}

/** A delegator's transparent delegations: [{ validator, amount }] in uerth. */
export async function delegations(delegator) {
  const data = await getOr(seg`/cosmos/staking/v1beta1/delegations/${delegator}`, {
    delegation_responses: [],
  });
  return (data.delegation_responses ?? []).map((d) => ({
    validator: d.delegation.validator_address,
    amount: d.balance.amount,
  }));
}

/** Pending uerth rewards, truncated from the chain's DecCoin representation. */
export async function totalRewards(delegator) {
  const data = await getOr(
    seg`/cosmos/distribution/v1beta1/delegators/${delegator}/rewards`,
    { total: [] },
  );
  const erth = (data.total ?? []).find((c) => c.denom === UERTH);
  return erth ? erth.amount.split(".")[0] : "0";
}

/** The operator address (earthvaloper…) that an account would own. */
export function valoperOf(address) {
  try {
    return toBech32(`${ADDRESS_PREFIX}valoper`, fromBech32(address, 90).data);
  } catch {
    return null;
  }
}
