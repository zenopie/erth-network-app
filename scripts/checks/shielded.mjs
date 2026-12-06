import { check, done, b64, stubLcd } from "./lib.mjs";
import * as shielded from "../../src/chain/shielded.js";

stubLcd({
  "/earth/shielded/v1/tree": {
    tree_size: "42",
    root: "deadbeef",
    anchor: { root: b64([0xab, 0xcd]), height: "120", time: "1800000000", tree_size: "42" },
  },
  "/earth/shielded/v1/turnstiles": {
    turnstiles: [{ denom: "uerth", in: "5000000", out: "1000000" }],
  },
  "/earth/shielded/v1/assets": {
    assets: [{ denom: "uerth", asset_id: b64([1, 2, 3]) }],
  },
  "/earth/shielded/v1/params": {
    params: { min_fee: "1000", root_window_seconds: "3600" },
  },
});

const t = await shielded.tree();
check("shielded tree read", t?.size === 42 && t.anchor?.root === "abcd" && t.anchor?.height === 120);
const ts = await shielded.turnstiles();
check("shielded turnstiles compute held = in - out", ts?.[0]?.held === "4000000");
const as = await shielded.assets();
check("shielded assets hex assetId", as?.[0]?.assetId === "010203");
const p = await shielded.params();
check("shielded params read", p?.minFee === "1000" && p?.rootWindowSeconds === 3600);

done();
