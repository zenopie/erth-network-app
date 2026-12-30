import { secp256k1 } from '@noble/curves/secp256k1';
import { ripemd160 } from '@noble/hashes/legacy.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { base64, bech32 } from '@scure/base';
import type { FeeGrantStatus, OnrampEnv } from './types';

const DEFAULT_EARTH_LCD_URL = 'https://lcd.erth.network';
const DEFAULT_SPEND_LIMIT_UERTH = '50000'; // 0.05 ERTH (~20 standard txs at 0.005 uerth/gas)
const DEFAULT_TTL_DAYS = 30;
const FEEGRANT_GAS_LIMIT = 200_000n;
const FEEGRANT_FEE_UERTH = '1500'; // >= ceil(200_000 * 0.005 uerth) with headroom
const EARTH_BECH32_PREFIX = 'earth';
const UERTH_DENOM = 'uerth';

const utf8 = new TextEncoder();

export interface FeeGrantResult {
  status: FeeGrantStatus;
  txHash: string | null;
  reason?: string;
}

// MARK: - Minimal Protobuf Wire Encoder (Cosmos SDK SIGN_MODE_DIRECT)

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function encodeVarint(value: bigint): Uint8Array {
  if (value < 0n) {
    throw new Error('Protobuf varint cannot encode negative value');
  }
  let v = value;
  const out: number[] = [];
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  out.push(Number(v));
  return new Uint8Array(out);
}

function encodeTag(fieldNumber: number, wireType: 0 | 2): Uint8Array {
  return encodeVarint(BigInt((fieldNumber << 3) | wireType));
}

function fieldVarint(fieldNumber: number, value: bigint): Uint8Array {
  if (value === 0n) {
    return new Uint8Array(0);
  }
  return concatBytes(encodeTag(fieldNumber, 0), encodeVarint(value));
}

function fieldBytes(fieldNumber: number, bytes: Uint8Array): Uint8Array {
  if (bytes.length === 0) {
    return new Uint8Array(0);
  }
  return concatBytes(encodeTag(fieldNumber, 2), encodeVarint(BigInt(bytes.length)), bytes);
}

function fieldString(fieldNumber: number, value: string): Uint8Array {
  if (value.length === 0) {
    return new Uint8Array(0);
  }
  return fieldBytes(fieldNumber, utf8.encode(value));
}

function encodeAny(typeUrl: string, value: Uint8Array): Uint8Array {
  return concatBytes(fieldString(1, typeUrl), fieldBytes(2, value));
}

function encodeCoin(denom: string, amount: string): Uint8Array {
  return concatBytes(fieldString(1, denom), fieldString(2, amount));
}

function encodeTimestamp(unixSeconds: bigint): Uint8Array {
  return fieldVarint(1, unixSeconds);
}

export function encodeMsgGrantAllowance(params: {
  granter: string;
  grantee: string;
  spendLimitUerth: string;
  expirationUnixSeconds: bigint;
}): Uint8Array {
  const basicAllowance = concatBytes(
    fieldBytes(1, encodeCoin(UERTH_DENOM, params.spendLimitUerth)),
    fieldBytes(2, encodeTimestamp(params.expirationUnixSeconds)),
  );
  const allowanceAny = encodeAny('/cosmos.feegrant.v1beta1.BasicAllowance', basicAllowance);
  const msgValue = concatBytes(
    fieldString(1, params.granter),
    fieldString(2, params.grantee),
    fieldBytes(3, allowanceAny),
  );
  return encodeAny('/cosmos.feegrant.v1beta1.MsgGrantAllowance', msgValue);
}

export function buildSignedFeeGrantTxRaw(params: {
  privateKeyBytes: Uint8Array;
  granter: string;
  grantee: string;
  chainId: string;
  accountNumber: bigint;
  sequence: bigint;
  spendLimitUerth: string;
  expirationUnixSeconds: bigint;
}): Uint8Array {
  const compressedPubKey = secp256k1.getPublicKey(params.privateKeyBytes, true);
  const msgAny = encodeMsgGrantAllowance({
    granter: params.granter,
    grantee: params.grantee,
    spendLimitUerth: params.spendLimitUerth,
    expirationUnixSeconds: params.expirationUnixSeconds,
  });

  // TxBody: field 1 = messages, field 2 = memo
  const bodyBytes = concatBytes(
    fieldBytes(1, msgAny),
    fieldString(2, 'Earth Wallet on-ramp gas grant'),
  );

  // AuthInfo: SignerInfo + Fee
  const pubKeyProto = fieldBytes(1, compressedPubKey);
  const pubKeyAny = encodeAny('/cosmos.crypto.secp256k1.PubKey', pubKeyProto);
  const modeInfoSingle = fieldVarint(1, 1n); // SIGN_MODE_DIRECT = 1
  const modeInfo = fieldBytes(1, modeInfoSingle);
  const signerInfo = concatBytes(
    fieldBytes(1, pubKeyAny),
    fieldBytes(2, modeInfo),
    fieldVarint(3, params.sequence),
  );
  const fee = concatBytes(
    fieldBytes(1, encodeCoin(UERTH_DENOM, FEEGRANT_FEE_UERTH)),
    fieldVarint(2, FEEGRANT_GAS_LIMIT),
  );
  const authInfoBytes = concatBytes(fieldBytes(1, signerInfo), fieldBytes(2, fee));

  // SignDoc: 1=body_bytes, 2=auth_info_bytes, 3=chain_id, 4=account_number
  const signDocBytes = concatBytes(
    fieldBytes(1, bodyBytes),
    fieldBytes(2, authInfoBytes),
    fieldString(3, params.chainId),
    fieldVarint(4, params.accountNumber),
  );

  const digest = sha256(signDocBytes);
  const sig = secp256k1.sign(digest, params.privateKeyBytes, { lowS: true });
  const signatureBytes = sig.toCompactRawBytes();

  // TxRaw: 1=body_bytes, 2=auth_info_bytes, 3=signatures
  return concatBytes(
    fieldBytes(1, bodyBytes),
    fieldBytes(2, authInfoBytes),
    fieldBytes(3, signatureBytes),
  );
}

export function deriveEarthAddressFromPrivateKey(privateKeyBytes: Uint8Array): string {
  const compressedPubKey = secp256k1.getPublicKey(privateKeyBytes, true);
  const hash160 = ripemd160(sha256(compressedPubKey));
  return bech32.encode(EARTH_BECH32_PREFIX, bech32.toWords(hash160));
}

function parseHexPrivateKey(raw: string): Uint8Array {
  const cleaned = raw.trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(cleaned)) {
    throw new Error('EARTH_FEEGRANT_GRANTER_PRIVATE_KEY must be a 32-byte hex private key');
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function queryUerthBalance(
  lcdBaseUrl: string,
  earthAddress: string,
  fetcher: typeof fetch,
): Promise<bigint> {
  const url = `${lcdBaseUrl}/cosmos/bank/v1beta1/balances/${encodeURIComponent(earthAddress)}/by_denom?denom=${UERTH_DENOM}`;
  const res = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Earth LCD balance query failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { balance?: { amount?: string } };
  const amount = data.balance?.amount ?? '0';
  return /^\d+$/.test(amount) ? BigInt(amount) : 0n;
}

async function hasExistingFeeGrant(
  lcdBaseUrl: string,
  granter: string,
  grantee: string,
  fetcher: typeof fetch,
): Promise<boolean> {
  const url = `${lcdBaseUrl}/cosmos/feegrant/v1beta1/allowance/${encodeURIComponent(granter)}/${encodeURIComponent(grantee)}`;
  const res = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (res.status === 404) {
    return false;
  }
  if (!res.ok) {
    // Cosmos gRPC-gateway returns 400/500 with "fee-grant not found" on some SDK versions.
    const text = await res.text().catch(() => '');
    if (text.toLowerCase().includes('not found')) {
      return false;
    }
    throw new Error(`Earth LCD feegrant query failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { allowance?: unknown };
  return Boolean(data.allowance);
}

async function queryAccountInfo(
  lcdBaseUrl: string,
  address: string,
  fetcher: typeof fetch,
): Promise<{ accountNumber: bigint; sequence: bigint }> {
  const url = `${lcdBaseUrl}/cosmos/auth/v1beta1/accounts/${encodeURIComponent(address)}`;
  const res = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Earth LCD account query failed for granter ${address} (HTTP ${res.status})`);
  }
  const data = (await res.json()) as {
    account?: {
      account_number?: string;
      sequence?: string;
      base_account?: { account_number?: string; sequence?: string };
    };
  };
  const acct = data.account?.base_account ?? data.account;
  if (!acct) {
    throw new Error(`Granter account ${address} not found on Earth LCD`);
  }
  return {
    accountNumber: BigInt(acct.account_number ?? '0'),
    sequence: BigInt(acct.sequence ?? '0'),
  };
}

/**
 * Grants a one-time `x/feegrant` `BasicAllowance` in `uerth` to first-time on-ramp
 * users whose transparent `earth1...` account currently holds `0 uerth` and has no
 * existing allowance from the sponsor wallet.
 *
 * Supports:
 * 1. Remote Cosmos signer webhook (`EARTH_FEEGRANT_SIGNER_URL`, recommended for production)
 * 2. Direct secp256k1 `SIGN_MODE_DIRECT` broadcast (`EARTH_FEEGRANT_GRANTER_PRIVATE_KEY`)
 * 3. Safe `pending_stub` fallback when neither is configured.
 */
export async function maybeGrantFirstTimeEarthGas(params: {
  earthAddress: string;
  earthChainId: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
  nowSeconds?: () => number;
}): Promise<FeeGrantResult> {
  const {
    earthAddress,
    earthChainId,
    env,
    fetcher = fetch,
    nowSeconds = () => Math.floor(Date.now() / 1000),
  } = params;

  const lcdBaseUrl = (env.EARTH_LCD_URL?.trim() || DEFAULT_EARTH_LCD_URL).replace(/\/$/, '');
  if (!lcdBaseUrl.startsWith('https://')) {
    return { status: 'failed', txHash: null, reason: 'EARTH_LCD_URL must use https://' };
  }
  const spendLimitUerth =
    env.EARTH_FEEGRANT_SPEND_LIMIT_UERTH?.trim() &&
    /^\d+$/.test(env.EARTH_FEEGRANT_SPEND_LIMIT_UERTH.trim())
      ? env.EARTH_FEEGRANT_SPEND_LIMIT_UERTH.trim()
      : DEFAULT_SPEND_LIMIT_UERTH;
  const ttlDays = Number(env.EARTH_FEEGRANT_TTL_DAYS ?? DEFAULT_TTL_DAYS);
  const safeTtlDays = Number.isFinite(ttlDays) && ttlDays > 0 && ttlDays <= 365 ? ttlDays : DEFAULT_TTL_DAYS;
  const expirationUnixSeconds = BigInt(nowSeconds() + Math.floor(safeTtlDays * 86_400));

  const remoteUrl = env.EARTH_FEEGRANT_SIGNER_URL?.trim();
  const granterKeyHex = env.EARTH_FEEGRANT_GRANTER_PRIVATE_KEY?.trim();

  if (!remoteUrl && !granterKeyHex) {
    console.info(
      `[onramp][stub] x/feegrant first-time uerth gas sponsorship not configured for ${earthAddress} on ${earthChainId}.`,
    );
    return { status: 'pending_stub', txHash: null };
  }

  try {
    // Only sponsor first-time users who currently hold 0 uerth.
    const balance = await queryUerthBalance(lcdBaseUrl, earthAddress, fetcher);
    if (balance > 0n) {
      return {
        status: 'skipped',
        txHash: null,
        reason: 'Recipient already holds uerth',
      };
    }

    if (remoteUrl) {
      if (!remoteUrl.startsWith('https://')) {
        throw new Error('EARTH_FEEGRANT_SIGNER_URL must use https://');
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (env.EARTH_FEEGRANT_SIGNER_AUTH_TOKEN?.trim()) {
        headers.Authorization = `Bearer ${env.EARTH_FEEGRANT_SIGNER_AUTH_TOKEN.trim()}`;
      }
      const res = await fetcher(remoteUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          chainId: earthChainId,
          grantee: earthAddress,
          spendLimitUerth,
          expirationUnixSeconds: expirationUnixSeconds.toString(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Remote feegrant signer failed with HTTP ${res.status}`);
      }
      const data = (await res.json()) as { status?: FeeGrantStatus; txHash?: string | null };
      return {
        status: data.status ?? 'granted',
        txHash: data.txHash ?? null,
      };
    }

    const privateKeyBytes = parseHexPrivateKey(granterKeyHex!);
    const granter = deriveEarthAddressFromPrivateKey(privateKeyBytes);

    if (await hasExistingFeeGrant(lcdBaseUrl, granter, earthAddress, fetcher)) {
      return {
        status: 'skipped',
        txHash: null,
        reason: 'Recipient already has an active fee allowance',
      };
    }

    const { accountNumber, sequence } = await queryAccountInfo(lcdBaseUrl, granter, fetcher);
    const txRawBytes = buildSignedFeeGrantTxRaw({
      privateKeyBytes,
      granter,
      grantee: earthAddress,
      chainId: earthChainId,
      accountNumber,
      sequence,
      spendLimitUerth,
      expirationUnixSeconds,
    });

    const broadcastRes = await fetcher(`${lcdBaseUrl}/cosmos/tx/v1beta1/txs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        tx_bytes: base64.encode(txRawBytes),
        mode: 'BROADCAST_MODE_SYNC',
      }),
    });

    const broadcastJson = (await broadcastRes.json().catch(() => ({}))) as {
      tx_response?: { code?: number; txhash?: string; raw_log?: string };
    };

    if (!broadcastRes.ok) {
      throw new Error(`Earth LCD broadcast failed (HTTP ${broadcastRes.status})`);
    }
    const txResponse = broadcastJson.tx_response;
    if (!txResponse || (txResponse.code ?? 0) !== 0) {
      throw new Error(
        `Earth x/feegrant rejected (code ${txResponse?.code ?? -1}): ${txResponse?.raw_log ?? 'unknown error'}`,
      );
    }

    return {
      status: 'granted',
      txHash: txResponse.txhash ?? null,
    };
  } catch (err) {
    // Fee sponsorship is best-effort and must never fail or revert the USDC bridge delivery.
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[onramp] x/feegrant sponsorship failed for ${earthAddress}: ${reason}`);
    return { status: 'failed', txHash: null, reason };
  }
}
