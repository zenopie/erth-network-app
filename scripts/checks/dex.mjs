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

stubLcd({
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
});

const ps = await dex.pools();
check("pools read", ps.length === 1 && ps[0].tokenDenom === "uanml");
const q = await dex.quoteSwap("10000000", "uerth", "uanml");
check("quoteSwap computes fallback exact AMM output", q && BigInt(q.outputAmount) > 0n);

done();
