import { check, done } from "./lib.mjs";
import {
  formatMacro,
  formatUnits,
  isKnownDenom,
  percentString,
  ratio,
  sumBig,
  toBigInt,
  toMicro,
} from "../../src/chain/tokens.js";

check("toMicro exact decimal (0.29 ERTH)", toMicro("0.29", "uerth") === "290000");
check("toMicro rejects extra precision", toMicro("0.0000001", "uerth") === "0");
check("toMicro rejects unknown denom", toMicro("10", "ibc/UNKNOWN") === "0");
check("toMicro rejects negative and scientific", toMicro("-1", "uerth") === "0" && toMicro("1e3", "uerth") === "0");
check("isKnownDenom knows uerth, uanml, dexlp/1", isKnownDenom("uerth") && isKnownDenom("uanml") && isKnownDenom("dexlp/1"));
check("isKnownDenom refuses unknown denom", !isKnownDenom("ibc/ABC"));
check("formatUnits handles > 2^53 exactly", formatUnits("9007199254740993123456", "uerth") === "9007199254740993.123456");
check("formatMacro formats large amounts", formatMacro("1234567890", "uerth", 2) === "1,234.56");
check("BigInt weights sum and percent", sumBig(["100000000000000000000", "300000000000000000000"]) === 400000000000000000000n);
check("percentString rounds half up", percentString("1", "3", 1) === "33.3");
check("ratio handles zero denominator", ratio("5", "0") === 0 && toBigInt("bad") === 0n);

done();
