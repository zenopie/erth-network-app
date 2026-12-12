import { check, done, stubLcd } from "./lib.mjs";
import W from "../fixtures/dex-swaps.json";
import * as dex from "../../src/chain/dex.js";

const fees = W.fees ?? [];
const hops = W.hops ?? [];
const twoHops = W.two_hop ?? [];
check("golden fixture loaded (fees, hops, two_hop)", fees.length > 0 && hops.length > 0 && twoHops.length > 0);

let feeMismatches = 0;
for (const v of fees) {
  const got = dex.exactFee(v.amount, v.fee);
  if (got.toString() !== String(v.fee_of)) {
    feeMismatches++;
    console.error(`  fee mismatch fee=${v.fee} amt=${v.amount}: got=${got} want=${v.fee_of}`);
  }
}
check(`exactFee matches chain across ${fees.length} golden vectors`, feeMismatches === 0);

let hopMismatches = 0;
for (const v of hops) {
  const r =
    v.dir === "hub_for_token"
      ? dex.exactHubToToken(v.reserve_erth, v.reserve_token, v.amount_in, v.fee)
      : dex.exactTokenToHub(v.reserve_erth, v.reserve_token, v.amount_in, v.fee);
  if (
    r.out.toString() !== String(v.amount_out) ||
    r.fee.toString() !== String(v.fee_erth) ||
    r.burn.toString() !== String(v.burn)
  ) {
    hopMismatches++;
    console.error(
      `  hop mismatch ${v.dir} fee=${v.fee} in=${v.amount_in}: got=(out=${r.out},fee=${r.fee},burn=${r.burn}) want=(${v.amount_out},${v.fee_erth},${v.burn})`,
    );
  }
}
check(`single-hop swaps match chain across ${hops.length} golden vectors`, hopMismatches === 0);

let twoHopMismatches = 0;
for (const v of twoHops) {
  const h1 = dex.exactTokenToHub(v.in_pool_erth, v.in_pool_token, v.amount_in, v.fee);
  const h2 = dex.exactHubToToken(v.out_pool_erth, v.out_pool_token, h1.out, v.fee);
  const fee = h1.fee + h2.fee;
  const burn = h1.burn + h2.burn;
  if (
    h1.out.toString() !== String(v.mid) ||
    h2.out.toString() !== String(v.amount_out) ||
    fee.toString() !== String(v.fee_erth) ||
    burn.toString() !== String(v.burn)
  ) {
    twoHopMismatches++;
    console.error(
      `  two-hop mismatch fee=${v.fee} in=${v.amount_in}: got=(mid=${h1.out},out=${h2.out},fee=${fee},burn=${burn}) want=(${v.mid},${v.amount_out},${v.fee_erth},${v.burn})`,
    );
  }
}
check(`two-hop routes match chain across ${twoHops.length} golden vectors`, twoHopMismatches === 0);

const baseRoutes = {
  "/earth/dex/v1/pool": {
    pool: [
      {
        pool_id: "1",
        reserve_erth: { denom: "uerth", amount: "1000000000" },
        reserve_token: { denom: "uanml", amount: "500000000" },
        volume_erth: "25000000",
        last_traded_day: "10",
      },
    ],
  },
  "/earth/dex/v1/params": { params: { swap_fee: "0.3", lp_unbonding_seconds: "604800" } },
};

// 1. Pre-v1.7.0 fallback: /earth/dex/v1/swap_fee and /earth/dex/v1/simulate_swap_exact_in unstubbed
stubLcd(baseRoutes);

const ps = await dex.pools();
check("pools read", ps.length === 1 && ps[0].tokenDenom === "uanml");
check("swapFeeDec falls back to params.swap_fee when /swap_fee is unavailable", (await dex.swapFeeDec()) === "0.3");
check("swapFeePercent falls back to params.swap_fee", (await dex.swapFeePercent()) === 0.3);
const q = await dex.quoteSwap("10000000", "uerth", "uanml");
check("quoteSwap computes fallback exact AMM output", q && BigInt(q.outputAmount) > 0n);

// 2. v1.7.0+ live reflexive /earth/dex/v1/swap_fee and /earth/dex/v1/simulate_swap_exact_in
stubLcd({
  ...baseRoutes,
  "/earth/dex/v1/swap_fee": {
    swap_fee: "0.12",
    min_swap_fee: "0.02",
    max_swap_fee: "0.3",
    daily_fee_volume: "5000000000000",
  },
  "/earth/dex/v1/simulate_swap_exact_in": {
    token_out: { denom: "uanml", amount: "4944560" },
    fee: { denom: "uerth", amount: "12000" },
    erth_burned: "6000",
  },
});

const liveFee = await dex.swapFee();
check("swapFee reads reflexive /earth/dex/v1/swap_fee", liveFee?.swapFee === "0.12" && liveFee?.minSwapFee === "0.02");
check("swapFeePercent prefers /earth/dex/v1/swap_fee over params", (await dex.swapFeePercent()) === 0.12);
const sim = await dex.quoteSwap("10000000", "uerth", "uanml");
check(
  "quoteSwap uses /earth/dex/v1/simulate_swap_exact_in when served",
  sim?.outputAmount === "4944560" && sim?.feeErth === "12000" && sim?.burnedErth === "6000",
);

done();
