import { bech32m } from "@scure/base";

/**
 * Structural BIP-350 bech32m decoders & validators for Earth Network (earth-4)
 * Orchard-style diversified shielded addresses, viewing keys, and per-tx payment disclosures.
 *
 * Canonical payloads (version 0x02):
 *   erthz1...   (76B):  0x02 || diversifier(11) || compress(pk_d)(32) || compress(auth_d)(32)
 *   erthfvk1... (129B): 0x02 || compress(ak)(32) || nk(32) || rivk(32) || compress(msg_pk)(32)
 *   erthivk1... (97B):  0x02 || dk(32) || ivk(32) || compress(msg_pk)(32)
 *   erthovk1... (33B):  0x02 || ovk(32)
 *   erthpay1... (143B): 0x02 || tx_hash(32) || action_idx(u16 BE) || recipient_payload(76) || esk(32)
 */

const FR_MODULUS =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const GRUMPKIN_N =
  21888242871839275222246405745257275088696311157297823662689037894645226208583n;
const HALF_FR = (FR_MODULUS - 1n) >> 1n;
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

function modPowFr(base, exp) {
  let result = 1n;
  let b = ((base % FR_MODULUS) + FR_MODULUS) % FR_MODULUS;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % FR_MODULUS;
    b = (b * b) % FR_MODULUS;
    e >>= 1n;
  }
  return result;
}

function isCanonicalFr(bytes) {
  return bytes.length === 32 && bytesToBigIntBE(bytes) < FR_MODULUS;
}

function isNonZeroCanonicalFr(bytes) {
  if (bytes.length !== 32) return false;
  const v = bytesToBigIntBE(bytes);
  return v > 0n && v < FR_MODULUS;
}

function isNonZeroCanonicalGrumpkinScalar(bytes) {
  if (bytes.length !== 32) return false;
  const v = bytesToBigIntBE(bytes);
  return v > 0n && v < GRUMPKIN_N;
}

export function isValidCompressedGrumpkin(bytes) {
  if (bytes.length !== 32) return false;
  if ((bytes[0] & 0x40) !== 0) return false;
  let x = BigInt(bytes[0] & 0x7f);
  for (let i = 1; i < 32; i++) x = (x << 8n) | BigInt(bytes[i]);
  if (x >= FR_MODULUS) return false;
  const rhs = (((((x * x) % FR_MODULUS) * x) % FR_MODULUS) + GRUMPKIN_B) % FR_MODULUS;
  return rhs !== 0n && modPowFr(rhs, HALF_FR) === 1n;
}

function decodeBech32mPayload(input, expectedHrp, expectedLen, expectedVersion = 2) {
  const s = String(input ?? "").trim();
  if (!s) throw new Error(`Empty ${expectedHrp} string`);
  if (!/^[\x21-\x7e]+$/.test(s)) {
    throw new Error("Non-ASCII character in bech32m");
  }
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) {
    throw new Error("Mixed case bech32m");
  }
  const expectedChars = expectedHrp.length + 1 + Math.ceil((expectedLen * 8) / 5) + 6;
  const { prefix, words } = bech32m.decode(s.toLowerCase(), expectedChars);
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
  const b = decodeBech32mPayload(input, "erthfvk", 129);
  const ak = b.slice(1, 33);
  const nk = b.slice(33, 65);
  const rivk = b.slice(65, 97);
  const msgPk = b.slice(97, 129);
  if (!isValidCompressedGrumpkin(ak)) {
    throw new Error("Invalid compressed Grumpkin spend-auth key ak");
  }
  if (!isCanonicalFr(nk)) throw new Error("Non-canonical nk");
  if (!isCanonicalFr(rivk)) throw new Error("Non-canonical rivk");
  if (!isValidCompressedGrumpkin(msgPk)) {
    throw new Error("Invalid compressed Grumpkin message-auth key msg_pk");
  }
  return {
    akHex: bytesToHex(ak),
    nkHex: bytesToHex(nk),
    rivkHex: bytesToHex(rivk),
    msgPkHex: bytesToHex(msgPk),
  };
}

export function decodeIncomingViewingKey(input) {
  const b = decodeBech32mPayload(input, "erthivk", 97);
  const dk = b.slice(1, 33);
  const ivk = b.slice(33, 65);
  const msgPk = b.slice(65, 97);
  if (!isNonZeroCanonicalFr(ivk)) throw new Error("Invalid or zero ivk");
  if (!isValidCompressedGrumpkin(msgPk)) {
    throw new Error("Invalid compressed Grumpkin message-auth key msg_pk");
  }
  return {
    dkHex: bytesToHex(dk),
    ivkHex: bytesToHex(ivk),
    msgPkHex: bytesToHex(msgPk),
  };
}

export function decodeOutgoingViewingKey(input) {
  const b = decodeBech32mPayload(input, "erthovk", 33);
  return {
    ovkHex: bytesToHex(b.slice(1, 33)),
  };
}

export function decodePaymentDisclosure(input) {
  const b = decodeBech32mPayload(input, "erthpay", 143);
  const txHashHex = bytesToHex(b.slice(1, 33));
  const actionIndex = (b[33] << 8) | b[34];
  const recipientPayload = b.slice(35, 111);
  if (recipientPayload[0] !== 2) {
    throw new Error(`Unsupported recipient version ${recipientPayload[0]}`);
  }
  const diversifier = recipientPayload.slice(1, 12);
  const pkD = recipientPayload.slice(12, 44);
  const authD = recipientPayload.slice(44, 76);
  if (!isValidCompressedGrumpkin(pkD)) {
    throw new Error("Invalid compressed Grumpkin pk_d in payment disclosure");
  }
  if (!isValidCompressedGrumpkin(authD)) {
    throw new Error("Invalid compressed Grumpkin auth_d in payment disclosure");
  }
  const recipientAddress = bech32m.encode("erthz", bech32m.toWords(recipientPayload), false);
  const esk = b.slice(111, 143);
  if (!isNonZeroCanonicalGrumpkinScalar(esk)) {
    throw new Error("Invalid ephemeral secret key esk");
  }
  return {
    txHashHex,
    actionIndex,
    recipientAddress,
    diversifierHex: bytesToHex(diversifier),
    pkDHex: bytesToHex(pkD),
    authDHex: bytesToHex(authD),
    eskHex: bytesToHex(esk),
  };
}
