import { bech32m } from "@scure/base";

/**
 * Structural BIP-350 bech32m decoders & validators for Earth Network (earth-3)
 * shielded addresses, Orchard-grade viewing keys, and per-tx payment disclosures.
 *
 * Canonical payloads (no 90-char BIP-173 cap):
 *   erthz1...   (65B):  0x01 || owner_pk(32) || ek_pub(32)
 *   erthfvk1... (161B): 0x01 || ak_x(32) || ak_y(32) || nk(32) || ek(32) || ovk(32)
 *   erthivk1... (65B):  0x01 || owner_pk(32) || ek(32)
 *   erthovk1... (33B):  0x01 || ovk(32)
 *   erthpay1... (132B): 0x01 || tx_hash(32) || action_idx(u16 BE) || recipient_payload(65) || esk(32)
 */

const FR_MODULUS =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const GRUMPKIN_B = FR_MODULUS - 17n;

function bytesToBigIntBE(bytes) {
  let out = 0n;
  for (let i = 0; i < bytes.length; i++) {
    out = (out << 8n) | BigInt(bytes[i]);
  }
  return out;
}

function bytesToHex(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) {
    s += bytes[i].toString(16).padStart(2, "0");
  }
  return s;
}

function isCanonicalFr(bytes) {
  return bytes.length === 32 && bytesToBigIntBE(bytes) < FR_MODULUS;
}

function isNonInfinityGrumpkinPoint(xBytes, yBytes) {
  if (!isCanonicalFr(xBytes) || !isCanonicalFr(yBytes)) return false;
  const x = bytesToBigIntBE(xBytes);
  const y = bytesToBigIntBE(yBytes);
  if (x === 0n && y === 0n) return false;
  const lhs = (y * y) % FR_MODULUS;
  const rhs = ((((x * x) % FR_MODULUS) * x) % FR_MODULUS + GRUMPKIN_B) % FR_MODULUS;
  return lhs === rhs;
}

function decodeBech32mPayload(input, expectedHrp, expectedLen, expectedVersion = 1) {
  const s = String(input ?? "").trim();
  if (!s) throw new Error(`Empty ${expectedHrp} string`);
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) {
    throw new Error("Mixed case bech32m");
  }
  const { prefix, words } = bech32m.decode(s.toLowerCase(), false);
  if (prefix !== expectedHrp) {
    throw new Error(`Expected prefix "${expectedHrp}", got "${prefix}"`);
  }
  const bytes = new Uint8Array(bech32m.fromWords(words));
  if (bytes.length !== expectedLen) {
    throw new Error(`Expected ${expectedLen} payload bytes, got ${bytes.length}`);
  }
  if (bytes[0] !== expectedVersion) {
    throw new Error(`Unsupported version ${bytes[0]}`);
  }
  return bytes;
}

export function decodeFullViewingKey(input) {
  const b = decodeBech32mPayload(input, "erthfvk", 161);
  const akX = b.slice(1, 33);
  const akY = b.slice(33, 65);
  const nk = b.slice(65, 97);
  if (!isNonInfinityGrumpkinPoint(akX, akY)) {
    throw new Error("Invalid Grumpkin spend-auth key ak");
  }
  if (!isCanonicalFr(nk)) throw new Error("Non-canonical nk");
  return {
    akXHex: bytesToHex(akX),
    akYHex: bytesToHex(akY),
    nkHex: bytesToHex(nk),
    ekHex: bytesToHex(b.slice(97, 129)),
    ovkHex: bytesToHex(b.slice(129, 161)),
  };
}

export function decodeIncomingViewingKey(input) {
  const b = decodeBech32mPayload(input, "erthivk", 65);
  const ownerPk = b.slice(1, 33);
  if (!isCanonicalFr(ownerPk)) throw new Error("Non-canonical owner_pk");
  return {
    ownerPkHex: bytesToHex(ownerPk),
    ekHex: bytesToHex(b.slice(33, 65)),
  };
}

export function decodeOutgoingViewingKey(input) {
  const b = decodeBech32mPayload(input, "erthovk", 33);
  return {
    ovkHex: bytesToHex(b.slice(1, 33)),
  };
}

export function decodePaymentDisclosure(input) {
  const b = decodeBech32mPayload(input, "erthpay", 132);
  const txHashHex = bytesToHex(b.slice(1, 33));
  const actionIndex = (b[33] << 8) | b[34];
  const recipientPayload = b.slice(35, 100);
  if (recipientPayload[0] !== 1) {
    throw new Error(`Unsupported recipient version ${recipientPayload[0]}`);
  }
  const ownerPk = recipientPayload.slice(1, 33);
  if (!isCanonicalFr(ownerPk)) throw new Error("Non-canonical recipient owner_pk");
  const recipientAddress = bech32m.encode("erthz", bech32m.toWords(recipientPayload), false);
  const eskHex = bytesToHex(b.slice(100, 132));
  return {
    txHashHex,
    actionIndex,
    recipientAddress,
    ownerPkHex: bytesToHex(ownerPk),
    ekPubHex: bytesToHex(recipientPayload.slice(33, 65)),
    eskHex,
  };
}
