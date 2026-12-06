import { toBech32 } from "@cosmjs/encoding";
import { check, done, b64, stubLcd } from "./lib.mjs";
import * as shieldedStaking from "../../src/chain/shieldedStaking.js";
import * as staking from "../../src/chain/staking.js";

const acc = toBech32("earth", new Uint8Array(20).fill(3));
const val = toBech32("earthvaloper", new Uint8Array(20).fill(3));

check("valoperOf derives operator address", staking.valoperOf(acc) === val);
check("vintageRetiresAt computes month + 13 UTC", shieldedStaking.vintageRetiresAt(202611) === Date.UTC(2027, 11, 1) / 1000);

stubLcd({
  "/cosmos/staking/v1beta1/pool": { pool: { bonded_tokens: "99000000" } },
  "/earth/shieldedstaking/v1/epoch": { epoch: { number: "14", start_time: "100", end_time: "200" } },
  "/earth/shieldedstaking/v1/stake_tree": { size: "9", root: b64([0x12, 0x34]) },
  "/earth/shieldedstaking/v1/validators": {
    height: "50",
    validators: [
      {
        validator: val,
        staking: { operator_address: val, status: "BOND_STATUS_BONDED", tokens: "99000000", description: { moniker: "Earth One" } },
        delegatable: true,
        rate: "1.05",
        backing: "50000000",
        supply: "47619047",
      },
    ],
    pagination: { next_key: "" },
  },
});

check("totalBonded read", (await staking.totalBonded()) === "99000000");
const ep = await shieldedStaking.epoch();
check("shieldedstaking epoch read", ep?.number === 14);
const st = await shieldedStaking.stakeTree();
check("shieldedstaking stakeTree hex root", st?.size === 9 && st.root === "1234");
const vs = await shieldedStaking.validators();
check("shieldedstaking validators read", vs?.validators.length === 1 && vs.validators[0].moniker === "Earth One");

done();
