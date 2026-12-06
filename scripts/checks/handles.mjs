import { bech32m } from "@scure/base";
import { check, done, rejects } from "./lib.mjs";
import * as handles from "../../src/chain/handles.js";

const validBytes = new Uint8Array(65).fill(7);
validBytes[0] = 1;
const goodAddr = bech32m.encode("erthz", bech32m.toWords(validBytes), 128);
const badVersionBytes = new Uint8Array(65).fill(7);
badVersionBytes[0] = 2;
const badVersionAddr = bech32m.encode("erthz", bech32m.toWords(badVersionBytes), 128);
const shortAddr = bech32m.encode("erthz", bech32m.toWords(new Uint8Array(64).fill(7)), 128);
const now = 1_800_000_000;
const exp = now + 86400 * 30;
const ren = exp + 86400 * 30;

check("validHandle accepts a-z 0-9 dash", handles.validHandle("earth-1") && !handles.validHandle("-bad") && !handles.validHandle("ab"));
check("addressProblem accepts valid 65-byte v1 erthz1 address", handles.addressProblem(goodAddr) === "");
check("addressProblem refuses wrong version or 64-byte payload", handles.addressProblem(badVersionAddr) !== "" && handles.addressProblem(shortAddr) !== "");
check("addressProblem refuses uppercase and bad prefix", handles.addressProblem(goodAddr.toUpperCase()) !== "" && handles.addressProblem("earth1abc") !== "");

const chainMap = await handles.readChainDirectory(async (start) => {
  if (!start) {
    return {
      handles: [
        { handle: "alice", address: goodAddr, status: "live", expiresAt: exp, renewalUntil: ren },
        { handle: "bob", address: goodAddr, status: "live", expiresAt: exp, renewalUntil: ren },
      ],
      next: "",
    };
  }
  return { handles: [], next: "" };
}, now);
check("readChainDirectory reads full map", chainMap.size === 2);

await rejects(
  "readChainDirectory rejects out-of-order handles",
  handles.readChainDirectory(async () => ({
    handles: [
      { handle: "zeta", address: goodAddr, status: "live", expiresAt: exp, renewalUntil: ren },
      { handle: "alpha", address: goodAddr, status: "live", expiresAt: exp, renewalUntil: ren },
    ],
    next: "",
  }), now),
);

const verified = handles.verifyAgainst(chainMap, chainMap);
check("verifyAgainst marks matching valid entries verified", verified.get("alice")?.verified === true);
check("validBase enforces chain id and 16-hex genesis", handles.validBase("/privacy/earth-2/0123456789abcdef", "earth-2", "0123456789abcdef") && !handles.validBase("/evil", "earth-2", "0123456789abcdef"));

done();
