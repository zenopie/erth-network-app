import { bech32m } from "@scure/base";
import { check, done, rejects } from "./lib.mjs";
import * as handles from "../../src/chain/handles.js";
import * as vk from "../../src/chain/viewingKeys.js";

// G_SPEND on Grumpkin: x = 0x2b484d8b..., canonical y <= (r-1)/2 => compressed == x.
const gSpendCompressed = Uint8Array.from(
  "2b484d8b090a9daa84cd3ef668487e4da10a2c9554796636bf5a80e59436d031".match(/../g).map((h) => parseInt(h, 16)),
);
const authDCompressed = Uint8Array.from(
  "003bfd7de6dd9c13863d41ef1b7a8af14bf74a7172b81307ba1690162cac426f".match(/../g).map((h) => parseInt(h, 16)),
);
const msgPkCompressed = Uint8Array.from(
  "abf0dfcebbb12872341f9b6dcbc3a499b44043847372062b93cd3b58746905ba".match(/../g).map((h) => parseInt(h, 16)),
);

const validBytes = new Uint8Array(76);
validBytes[0] = 2;
validBytes.fill(7, 1, 12);
validBytes.set(gSpendCompressed, 12);
validBytes.set(authDCompressed, 44);
const goodAddr = bech32m.encode("erthz", bech32m.toWords(validBytes), 160);
const badVersionBytes = new Uint8Array(validBytes);
badVersionBytes[0] = 1;
const badVersionAddr = bech32m.encode("erthz", bech32m.toWords(badVersionBytes), 160);
const shortAddr = bech32m.encode("erthz", bech32m.toWords(validBytes.slice(0, 75)), 160);
const offCurvePkDBytes = new Uint8Array(validBytes);
offCurvePkDBytes[12] |= 0x40; // reserved bit 254 set on pk_d
const offCurvePkDAddr = bech32m.encode("erthz", bech32m.toWords(offCurvePkDBytes), 160);
const offCurveAuthDBytes = new Uint8Array(validBytes);
offCurveAuthDBytes[44] |= 0x40; // reserved bit 254 set on auth_d
const offCurveAuthDAddr = bech32m.encode("erthz", bech32m.toWords(offCurveAuthDBytes), 160);
const now = 1_800_000_000;
const exp = now + 86400 * 30;
const ren = exp + 86400 * 30;

check("validHandle accepts a-z 0-9 dash", handles.validHandle("alice-1") && !handles.validHandle("-bad") && !handles.validHandle("ab"));
check("addressProblem accepts valid 76-byte v2 diversified erthz1 address", handles.addressProblem(goodAddr) === "" && goodAddr.length === 134);
check(
  "addressProblem refuses wrong version, wrong length, or invalid pk_d/auth_d point",
  handles.addressProblem(badVersionAddr) !== "" &&
    handles.addressProblem(shortAddr) !== "" &&
    handles.addressProblem(offCurvePkDAddr) !== "" &&
    handles.addressProblem(offCurveAuthDAddr) !== "",
);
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

// Viewing keys & per-tx payment disclosure structural checks (earth-4 v2 diversified + read-only msg_pk)
const ivkPayload = new Uint8Array(97).fill(3);
ivkPayload[0] = 2;
ivkPayload.set(msgPkCompressed, 65);
const ivkStr = bech32m.encode("erthivk", bech32m.toWords(ivkPayload), false);
check("decodeIncomingViewingKey accepts 97-byte v2 erthivk1", vk.decodeIncomingViewingKey(ivkStr).msgPkHex.startsWith("abf0dfce"));

const ovkPayload = new Uint8Array(33).fill(5);
ovkPayload[0] = 2;
const ovkStr = bech32m.encode("erthovk", bech32m.toWords(ovkPayload), false);
check("decodeOutgoingViewingKey accepts 33-byte v2 erthovk1", vk.decodeOutgoingViewingKey(ovkStr).ovkHex.length === 64);

const fvkPayload = new Uint8Array(129).fill(4);
fvkPayload[0] = 2;
fvkPayload.set(gSpendCompressed, 1);
fvkPayload.set(msgPkCompressed, 97);
const fvkStr = bech32m.encode("erthfvk", bech32m.toWords(fvkPayload), false);
const decodedFvk = vk.decodeFullViewingKey(fvkStr);
check("decodeFullViewingKey validates compressed Grumpkin ak & msg_pk on 129-byte erthfvk1", decodedFvk.akHex.startsWith("2b484d8b") && decodedFvk.msgPkHex.startsWith("abf0dfce"));

const expectThrows = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

const badFvkPayload = new Uint8Array(fvkPayload);
badFvkPayload[1] |= 0x40; // reserved bit 254 set on ak
check("decodeFullViewingKey rejects bad compressed ak", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(badFvkPayload), false))));

const badFvkMsgPk = new Uint8Array(fvkPayload);
badFvkMsgPk[97] |= 0x40; // reserved bit 254 set on msg_pk
check("decodeFullViewingKey rejects bad compressed msg_pk", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(badFvkMsgPk), false))));

const infFvkPayload = new Uint8Array(fvkPayload);
infFvkPayload.fill(0, 1, 33); // x = 0 -> -17 is not a square mod r
check("decodeFullViewingKey rejects zero/off-curve ak", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(infFvkPayload), false))));

const nonCanonFvk = new Uint8Array(fvkPayload);
nonCanonFvk.fill(0xff, 33, 65); // nk >= Fr modulus
check("decodeFullViewingKey rejects non-canonical nk (>= p)", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(nonCanonFvk), false))));

const wrongVerFvk = new Uint8Array(fvkPayload);
wrongVerFvk[0] = 1;
check("decodeFullViewingKey rejects wrong version", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(wrongVerFvk), false))));

check("decodeFullViewingKey rejects wrong length", expectThrows(() => vk.decodeFullViewingKey(bech32m.encode("erthfvk", bech32m.toWords(fvkPayload.slice(0, 128)), false))));

const mixedCaseFvk = fvkStr.slice(0, 4).toUpperCase() + fvkStr.slice(4);
check("decodeFullViewingKey rejects mixed-case bech32m", expectThrows(() => vk.decodeFullViewingKey(mixedCaseFvk)));
const kelvinFvk = fvkStr.toUpperCase().replace("K", "\u212A");
check("decodeFullViewingKey rejects non-ASCII Kelvin sign folding", expectThrows(() => vk.decodeFullViewingKey(kelvinFvk)));

const nonCanonIvk = new Uint8Array(ivkPayload);
nonCanonIvk.fill(0xff, 33, 65); // ivk >= Fr modulus
check("decodeIncomingViewingKey rejects non-canonical ivk", expectThrows(() => vk.decodeIncomingViewingKey(bech32m.encode("erthivk", bech32m.toWords(nonCanonIvk), false))));

const zeroIvk = new Uint8Array(ivkPayload);
zeroIvk.fill(0, 33, 65); // ivk == 0
check("decodeIncomingViewingKey rejects zero ivk", expectThrows(() => vk.decodeIncomingViewingKey(bech32m.encode("erthivk", bech32m.toWords(zeroIvk), false))));

const badIvkMsgPk = new Uint8Array(ivkPayload);
badIvkMsgPk[65] |= 0x40;
check("decodeIncomingViewingKey rejects bad compressed msg_pk", expectThrows(() => vk.decodeIncomingViewingKey(bech32m.encode("erthivk", bech32m.toWords(badIvkMsgPk), false))));

const payPayload = new Uint8Array(143).fill(9);
payPayload[0] = 2;
payPayload[33] = 0;
payPayload[34] = 2;
payPayload.set(validBytes, 35);
const payStr = bech32m.encode("erthpay", bech32m.toWords(payPayload), false);
const decodedPay = vk.decodePaymentDisclosure(payStr);
check("decodePaymentDisclosure decodes 143-byte erthpay1", decodedPay.actionIndex === 2 && decodedPay.recipientAddress === goodAddr && decodedPay.authDHex.startsWith("003bfd7d"));

// Golden chain vector cross-checks
const goldenAddr = "erthz1qtrhzukcsvlvzzj56acp7gwgnhnzjps3jksdlezcd2azryscds5uqsnlmqljhe2prlhe3csq807hmekansfcv02paudh4zh3f0m55utjhqfs0wskjqtzetzzdumd3eht";
const goldenFvk = "erthfvk1qgzmaexsk4s8jxmmmxzrsdnf3zc9ml0puz9xt9j4t3hwruzlacllcqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq8qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpx6huxle6amz2rjxs0ekmwtcwjfndzqgwz8xusx9wfu6w6cw35stwserxyxa";
const goldenIvk = "erthivk1qffmaj42r9r9ahrjelz9yma0hg06p62zdxt3pzsvqugf03p4phx7zyjt2gcat0qsuhhtgjh6z7mcdra8p0rk7laga4wfrpskqt07d4q540cdln4mky58ydqlndkuhsaynx6yqsuywdeqv2une5a4sarfqkaq7004f9";
const goldenPay = "erthpay1q2s2rg4r5jj6dfag4x42ht9d46hmpvdjkw6ttd4hhzum4wauhklt7qqzqtrhzukcsvlvzzj56acp7gwgnhnzjps3jksdlezcd2azryscds5uqsnlmqljhe2prlhe3csq807hmekansfcv02paudh4zh3f0m55utjhqfs0wskjqtzetzzduk46tlhl4482d775hrq6kxghtx3w68c3rsl3ynvzs7lugtvlwjnsttjcls";
check("golden chain erthz1/erthfvk1/erthivk1/erthpay1 decode cleanly",
  handles.addressProblem(goldenAddr) === "" &&
  vk.decodeFullViewingKey(goldenFvk).msgPkHex === "abf0dfcebbb12872341f9b6dcbc3a499b44043847372062b93cd3b58746905ba" &&
  vk.decodeIncomingViewingKey(goldenIvk).msgPkHex === "abf0dfcebbb12872341f9b6dcbc3a499b44043847372062b93cd3b58746905ba" &&
  vk.decodePaymentDisclosure(goldenPay).recipientAddress === goldenAddr,
);

done();
