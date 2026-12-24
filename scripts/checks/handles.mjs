import { bech32m } from "@scure/base";
import { check, done, rejects } from "./lib.mjs";
import * as handles from "../../src/chain/handles.js";
import * as vk from "../../src/chain/viewingKeys.js";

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

check("validHandle accepts a-z 0-9 dash", handles.validHandle("alice-1") && !handles.validHandle("-bad") && !handles.validHandle("ab"));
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
check("validBase enforces chain id and 16-hex genesis", handles.validBase("/privacy/earth-4/0123456789abcdef", "earth-4", "0123456789abcdef") && !handles.validBase("/evil", "earth-4", "0123456789abcdef"));

// Viewing keys & per-tx payment disclosure structural checks (earth-3)
const ivkPayload = new Uint8Array(65).fill(3);
ivkPayload[0] = 1;
const ivkStr = bech32m.encode("erthivk", bech32m.toWords(ivkPayload), false);
check("decodeIncomingViewingKey accepts 65-byte v1 erthivk1", vk.decodeIncomingViewingKey(ivkStr).ownerPkHex.length === 64);

const ovkPayload = new Uint8Array(33).fill(5);
ovkPayload[0] = 1;
const ovkStr = bech32m.encode("erthovk", bech32m.toWords(ovkPayload), false);
check("decodeOutgoingViewingKey accepts 33-byte v1 erthovk1", vk.decodeOutgoingViewingKey(ovkStr).ovkHex.length === 64);

const fvkPayload = new Uint8Array(161).fill(4);
fvkPayload[0] = 1;
// G_SPEND on Grumpkin: x = 0x2b484d8b..., y = 0x0b11f4a0...
const gSpendX = Uint8Array.from(
  "2b484d8b090a9daa84cd3ef668487e4da10a2c9554796636bf5a80e59436d031".match(/../g).map((h) => parseInt(h, 16)),
);
const gSpendY = Uint8Array.from(
  "0b11f4a0cb6acc0a44e19fc9bf178291011a67ac375bf1f6aae67a35d5fa90d0".match(/../g).map((h) => parseInt(h, 16)),
);
fvkPayload.set(gSpendX, 1);
fvkPayload.set(gSpendY, 33);
const fvkStr = bech32m.encode("erthfvk", bech32m.toWords(fvkPayload), false);
check("decodeFullViewingKey validates Grumpkin ak on 161-byte erthfvk1", vk.decodeFullViewingKey(fvkStr).akXHex.startsWith("2b484d8b"));

const expectThrows = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

const badFvkPayload = new Uint8Array(fvkPayload);
badFvkPayload[64] ^= 1; // off curve
check("decodeFullViewingKey rejects off-curve ak", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(badFvkPayload), false))));

const infFvkPayload = new Uint8Array(fvkPayload);
infFvkPayload.fill(0, 1, 65); // infinity (0, 0)
check("decodeFullViewingKey rejects infinity ak", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(infFvkPayload), false))));

const nonCanonFvk = new Uint8Array(fvkPayload);
nonCanonFvk.fill(0xff, 65, 97); // nk >= Fr modulus
check("decodeFullViewingKey rejects non-canonical nk (>= p)", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(nonCanonFvk), false))));

const wrongVerFvk = new Uint8Array(fvkPayload);
wrongVerFvk[0] = 2;
check("decodeFullViewingKey rejects wrong version", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(wrongVerFvk), false))));

check("decodeFullViewingKey rejects wrong length", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(fvkPayload.slice(0, 160)), false))));

const mixedCaseFvk = fvkStr.slice(0, 4).toUpperCase() + fvkStr.slice(4);
check("decodeFullViewingKey rejects mixed-case bech32m", expectThrows(() => vk.decodeFullViewingKey(mixedCaseFvk)));

const nonCanonIvk = new Uint8Array(ivkPayload);
nonCanonIvk.fill(0xff, 1, 33); // owner_pk >= Fr modulus
check("decodeIncomingViewingKey rejects non-canonical owner_pk", expectThrows(() => vk.decodeIncomingViewingKey(bech32m.encode("erthivk", bech32m.toWords(nonCanonIvk), false))));

const payPayload = new Uint8Array(132).fill(9);
payPayload[0] = 1;
payPayload[33] = 0;
payPayload[34] = 2;
payPayload.set(validBytes, 35);
const payStr = bech32m.encode("erthpay", bech32m.toWords(payPayload), false);
const decodedPay = vk.decodePaymentDisclosure(payStr);
check("decodePaymentDisclosure decodes 132-byte erthpay1", decodedPay.actionIndex === 2 && decodedPay.recipientAddress === goodAddr);

done();
