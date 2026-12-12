import { check, done, stubLcd } from "./lib.mjs";
import W from "../fixtures/dex-swaps.json";
import * as dex from "../../src/chain/dex.js";

for (const v of W.vectors ?? []) {
  if (v.direction === "hub_to_token") {
    const r = dex.exactHubToToken(v.reserve_erth, v.reserve_token, v.amount_in, v.swap_fee);
    check(`hub->token ${v.name ?? v.amount_in}`, r.out.toString() === String(v.amount_out));
  } else if (v.direction === "token_to_hub") {
    const r = dex.exactTokenToHub(v.reserve_erth, v.reserve_token, v.amount_in, v.swap_fee);
    check(`token->hub ${v.name ?? v.amount_in}`, r.out.toString() === String(v.amount_out));
  }
}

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
