import { bech32 } from '@scure/base';
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  fallback,
  hexToBytes,
  http,
  type Address,
  type Hex,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import type { GasSponsorStatus, OnrampEnv, PreparedIbcTransferPayload } from './types';

export class SignedTxValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SignedTxValidationError';
  }
}

export const INJECTIVE_COSMOS_CHAIN_ID = 'injective-1';
export const INJECTIVE_EVM_CHAIN_ID = 1776;
export const DEFAULT_INJECTIVE_LCD_URL = 'https://sentry.lcd.injective.network';
export const DEFAULT_INJECTIVE_EVM_RPC_URL = 'https://sentry.evm-rpc.injective.network';
const FALLBACK_INJECTIVE_EVM_RPC_URLS = [
  'https://sentry.evm-rpc.injective.network',
  'https://injective-evm-rpc.publicnode.com',
] as const;
export const DEFAULT_INJECTIVE_TO_EARTH_CHANNEL = 'channel-517';
export const INJECTIVE_USDC_EVM_ADDRESS = '0xa00C59fF5a080D2b954d0c75e46E22a0c371235a' as Address;
export const DEFAULT_INJECTIVE_USDC_BANK_DENOM = `erc20:${INJECTIVE_USDC_EVM_ADDRESS}`;

const MIN_INJ_GAS_BALANCE_WEI = 300_000_000_000_000n; // 0.0003 INJ
const DEFAULT_INJ_GAS_DRIP_WEI = 800_000_000_000_000n; // 0.0008 INJ (~3-4 ERC-20 hook IBC transfers)
const MAX_INJ_GAS_DRIP_WEI = 2_000_000_000_000_000n; // 0.002 INJ hard cap
// Injective `erc20:0xa00C...` USDC runs an EVM bank transfer hook using ~315k-330k gas.
const DEFAULT_IBC_GAS_LIMIT = '450000';
const DEFAULT_IBC_FEE_INJ = '225000000000000'; // 0.000225 INJ (500000000inj * 450k)
const MAX_SIGNED_IBC_TX_BYTES = 8_192;
const IBC_TIMEOUT_NS = 15n * 60n * 1_000_000_000n; // 15 minutes

const injectiveEvmChain = defineChain({
  id: INJECTIVE_EVM_CHAIN_ID,
  name: 'Injective',
  nativeCurrency: { name: 'Injective', symbol: 'INJ', decimals: 18 },
  rpcUrls: { default: { http: [DEFAULT_INJECTIVE_EVM_RPC_URL] } },
});

function injectiveLcdUrl(env: OnrampEnv): string {
  const url = (env.INJECTIVE_LCD_URL?.trim() || DEFAULT_INJECTIVE_LCD_URL).replace(/\/$/, '');
  if (!url.startsWith('https://')) {
    throw new Error('INJECTIVE_LCD_URL must use https://');
  }
  return url;
}

function injectiveEvmRpcUrl(env: OnrampEnv): string {
  const url = (env.INJECTIVE_EVM_RPC_URL?.trim() || DEFAULT_INJECTIVE_EVM_RPC_URL).replace(
    /\/$/,
    '',
  );
  if (!url.startsWith('https://')) {
    throw new Error('INJECTIVE_EVM_RPC_URL must use https://');
  }
  return url;
}

function earthLcdUrl(env: OnrampEnv): string {
  const url = (env.EARTH_LCD_URL?.trim() || 'https://lcd.erth.network').replace(/\/$/, '');
  if (!url.startsWith('https://')) {
    throw new Error('EARTH_LCD_URL must use https://');
  }
  return url;
}

export function injectiveChannelToEarth(env: OnrampEnv): string {
  return env.INJECTIVE_TO_EARTH_CHANNEL?.trim() || DEFAULT_INJECTIVE_TO_EARTH_CHANNEL;
}

export function injectiveUsdcBankDenom(env: OnrampEnv): string {
  return env.INJECTIVE_USDC_DENOM?.trim() || DEFAULT_INJECTIVE_USDC_BANK_DENOM;
}

/**
 * Converts a 20-byte EVM `0x...` address into its unified Injective `inj1...` Bech32 address.
 */
export function evmAddressToInjectiveAddress(evmAddress: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(evmAddress)) {
    throw new Error('Invalid EVM address for Injective conversion');
  }
  return bech32.encode('inj', bech32.toWords(hexToBytes(evmAddress as Hex)));
}

/**
 * Reads a Cosmos bank balance by denom on any Cosmos LCD (Injective or Earth).
 */
export async function queryCosmosBankBalance(params: {
  lcdUrl: string;
  address: string;
  denom: string;
  fetcher?: typeof fetch;
}): Promise<bigint> {
  const { lcdUrl, address, denom, fetcher = fetch } = params;
  const encodedDenom = encodeURIComponent(denom);
  const res = await fetcher(
    `${lcdUrl}/cosmos/bank/v1beta1/balances/${encodeURIComponent(address)}/by_denom?denom=${encodedDenom}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
  );
  if (!res.ok) {
    throw new Error(`Cosmos bank balance query failed with HTTP ${res.status}`);
  }
  const body = (await res.json()) as { balance?: { amount?: string } };
  const raw = body.balance?.amount ?? '0';
  return /^\d+$/.test(raw) ? BigInt(raw) : 0n;
}

export async function getInjectiveUsdcBalance(params: {
  userBaseAddress: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
}): Promise<bigint> {
  const injAddress = evmAddressToInjectiveAddress(params.userBaseAddress);
  return queryCosmosBankBalance({
    lcdUrl: injectiveLcdUrl(params.env),
    address: injAddress,
    denom: injectiveUsdcBankDenom(params.env),
    fetcher: params.fetcher,
  });
}

export async function getEarthIbcUsdcBalance(params: {
  earthAddress: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
}): Promise<bigint> {
  const denom = params.env.EARTH_IBC_USDC_DENOM?.trim();
  if (!denom) return 0n;
  return queryCosmosBankBalance({
    lcdUrl: earthLcdUrl(params.env),
    address: params.earthAddress,
    denom,
    fetcher: params.fetcher,
  });
}

/**
 * Non-custodial Injective INJ gas-dust sponsor over Injective EVM (`chainId 1776`).
 * Drips tiny INJ dust (`0.0005 INJ`) so the user's unified `inj1...` account exists
 * on-chain and can sign & broadcast its native IBC `MsgTransfer` to `earth-4`.
 */
export async function maybeSponsorInjectiveGasDust(params: {
  userBaseAddress: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
}): Promise<{ status: GasSponsorStatus; txHash: Hex | null; reason?: string }> {
  const { userBaseAddress, env, fetcher = fetch } = params;
  if (!/^0x[0-9a-fA-F]{40}$/.test(userBaseAddress)) {
    return { status: 'failed', txHash: null, reason: 'Invalid user Base/Injective address' };
  }

  const rpcUrl = injectiveEvmRpcUrl(env);
  const safeFetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    fetcher(input, init)) as typeof fetch;
  const transport =
    fetcher !== fetch
      ? http(rpcUrl, { fetchFn: safeFetch })
      : fallback(
          Array.from(new Set([rpcUrl, ...FALLBACK_INJECTIVE_EVM_RPC_URLS])).map((url) =>
            http(url, { fetchFn: safeFetch, retryCount: 1 }),
          ),
        );
  const publicClient = createPublicClient({ chain: injectiveEvmChain, transport });

  try {
    const balance = await publicClient.getBalance({ address: userBaseAddress as Address });
    if (balance >= MIN_INJ_GAS_BALANCE_WEI) {
      return { status: 'skipped', txHash: null, reason: 'User already holds sufficient INJ gas' };
    }

    const rawKey = env.INJECTIVE_GAS_SPONSOR_PRIVATE_KEY?.trim();
    if (!rawKey) {
      return {
        status: 'pending_stub',
        txHash: null,
        reason: 'INJECTIVE_GAS_SPONSOR_PRIVATE_KEY not configured',
      };
    }

    const prefixedKey = (rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`) as Hex;
    if (!/^0x[0-9a-fA-F]{64}$/.test(prefixedKey)) {
      return { status: 'failed', txHash: null, reason: 'Invalid Injective gas sponsor key' };
    }

    const configuredDrip = env.INJECTIVE_GAS_DRIP_WEI
      ? BigInt(env.INJECTIVE_GAS_DRIP_WEI)
      : DEFAULT_INJ_GAS_DRIP_WEI;
    const dripWei =
      configuredDrip > MAX_INJ_GAS_DRIP_WEI
        ? MAX_INJ_GAS_DRIP_WEI
        : configuredDrip > 0n
          ? configuredDrip
          : DEFAULT_INJ_GAS_DRIP_WEI;

    const sponsorAccount = privateKeyToAccount(prefixedKey);
    const walletClient = createWalletClient({
      account: sponsorAccount,
      chain: injectiveEvmChain,
      transport,
    });
    const txHash = await walletClient.sendTransaction({
      to: userBaseAddress as Address,
      value: dripWei,
      gas: 21_000n,
    });

    // Wait briefly for confirmation so the user's EthAccount exists before querying account_number.
    await publicClient
      .waitForTransactionReceipt({ hash: txHash, timeout: 15_000 })
      .catch(() => {});

    return { status: 'granted', txHash };
  } catch (err) {
    console.warn('[onramp] Injective INJ gas sponsor failed:', err instanceof Error ? err.name : String(err));
    return { status: 'failed', txHash: null, reason: 'Injective INJ gas drip failed' };
  }
}

async function queryInjectiveAccount(params: {
  injAddress: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
}): Promise<{ accountNumber: string; sequence: string }> {
  const { injAddress, env, fetcher = fetch } = params;
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetcher(
      `${injectiveLcdUrl(env)}/cosmos/auth/v1beta1/accounts/${encodeURIComponent(injAddress)}`,
      { method: 'GET', headers: { Accept: 'application/json' } },
    );
    if (res.ok) {
      const parsed = (await res.json()) as {
        account?: {
          account_number?: string;
          sequence?: string;
          base_account?: { account_number?: string; sequence?: string };
        };
      };
      const base = parsed.account?.base_account ?? parsed.account;
      const accountNumber = base?.account_number;
      const sequence = base?.sequence ?? '0';
      if (accountNumber && /^\d+$/.test(accountNumber) && /^\d+$/.test(sequence)) {
        return { accountNumber, sequence };
      }
      lastError = new Error('Injective account not initialized on-chain yet');
    } else {
      lastError = new Error(`Injective account query failed with HTTP ${res.status}`);
    }
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  throw lastError ?? new Error('Injective account not initialized on-chain yet');
}

/**
 * Prepares unsigned Cosmos `ibc.applications.transfer.v1.MsgTransfer` parameters
 * for the user's iOS wallet to sign locally on-device with `EvmKey` (`ethsecp256k1`).
 */
export async function buildUnsignedInjectiveIbcForUser(params: {
  orderId: string;
  userBaseAddress: string;
  earthAddress: string;
  maxAmountUnits: bigint;
  env: OnrampEnv;
  fetcher?: typeof fetch;
  nowMs?: number;
}): Promise<PreparedIbcTransferPayload> {
  const { orderId, userBaseAddress, earthAddress, maxAmountUnits, env, fetcher = fetch } = params;
  const injAddress = evmAddressToInjectiveAddress(userBaseAddress);
  const denom = injectiveUsdcBankDenom(env);
  const channel = injectiveChannelToEarth(env);

  const liveBalance = await queryCosmosBankBalance({
    lcdUrl: injectiveLcdUrl(env),
    address: injAddress,
    denom,
    fetcher,
  });
  if (liveBalance <= 0n) {
    throw new Error('USDC.inj has not arrived on your Injective wallet yet.');
  }

  const sendUnits =
    maxAmountUnits > 0n && liveBalance > maxAmountUnits ? maxAmountUnits : liveBalance;
  const { accountNumber, sequence } = await queryInjectiveAccount({ injAddress, env, fetcher });
  const nowNs = BigInt(params.nowMs ?? Date.now()) * 1_000_000n;
  const timeoutTimestampNs = (nowNs + IBC_TIMEOUT_NS).toString();

  return {
    orderId,
    chainId: INJECTIVE_COSMOS_CHAIN_ID,
    sourcePort: 'transfer',
    sourceChannel: channel,
    tokenDenom: denom,
    tokenAmount: sendUnits.toString(),
    sender: injAddress,
    receiver: earthAddress,
    accountNumber,
    sequence,
    gasLimit: DEFAULT_IBC_GAS_LIMIT,
    feeAmountInj: DEFAULT_IBC_FEE_INJ,
    timeoutTimestampNs,
  };
}

// --- Minimal Protobuf Reader for Strict TxRaw / MsgTransfer Validation ---

function readVarint(buf: Uint8Array, offset: number): { value: bigint; next: number } {
  let result = 0n;
  let shift = 0n;
  let pos = offset;
  while (pos < buf.length && shift <= 63n) {
    const byte = buf[pos++]!;
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return { value: result, next: pos };
    }
    shift += 7n;
  }
  throw new SignedTxValidationError('Malformed protobuf varint in signed IBC transaction');
}

function readLengthDelimited(buf: Uint8Array, offset: number): { bytes: Uint8Array; next: number } {
  const { value, next } = readVarint(buf, offset);
  const len = Number(value);
  if (!Number.isSafeInteger(len) || len < 0 || next + len > buf.length) {
    throw new SignedTxValidationError('Malformed protobuf length in signed IBC transaction');
  }
  return { bytes: buf.subarray(next, next + len), next: next + len };
}

function parseProtoFields(buf: Uint8Array): Map<number, Uint8Array[]> {
  const fields = new Map<number, Uint8Array[]>();
  let pos = 0;
  while (pos < buf.length) {
    const { value: tag, next } = readVarint(buf, pos);
    const fieldNum = Number(tag >> 3n);
    const wireType = Number(tag & 7n);
    pos = next;
    if (wireType === 0) {
      const v = readVarint(buf, pos);
      pos = v.next;
    } else if (wireType === 2) {
      const ld = readLengthDelimited(buf, pos);
      const arr = fields.get(fieldNum) ?? [];
      arr.push(ld.bytes);
      fields.set(fieldNum, arr);
      pos = ld.next;
    } else if (wireType === 1) {
      pos += 8;
    } else if (wireType === 5) {
      pos += 4;
    } else {
      throw new SignedTxValidationError('Unsupported protobuf wire type in signed IBC transaction');
    }
    if (pos > buf.length) {
      throw new SignedTxValidationError('Truncated protobuf payload in signed IBC transaction');
    }
  }
  return fields;
}

function decodeBase64(b64: string): Uint8Array {
  const cleaned = b64.trim();
  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    throw new SignedTxValidationError('signedTxBytesBase64 must be valid base64');
  }
  let bin: string;
  try {
    bin = atob(cleaned);
  } catch {
    throw new SignedTxValidationError('signedTxBytesBase64 is not valid base64');
  }
  if (bin.length === 0 || bin.length > MAX_SIGNED_IBC_TX_BYTES) {
    throw new SignedTxValidationError('Signed IBC transaction size is out of bounds');
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Strictly validates that the user-signed `TxRaw` contains exactly one
 * `/ibc.applications.transfer.v1.MsgTransfer` moving `INJECTIVE_USDC_DENOM`
 * from the order's `inj1...` address over `channel-517` to the order's `earth1...` address.
 */
export function verifySignedInjectiveIbcTx(params: {
  signedTxBytesBase64: string;
  expectedSender: string;
  expectedReceiver: string;
  expectedChannel: string;
  expectedDenom: string;
}): { tokenAmount: bigint } {
  const rawBytes = decodeBase64(params.signedTxBytesBase64);
  const decoder = new TextDecoder();

  const txRawFields = parseProtoFields(rawBytes);
  const bodyBytes = txRawFields.get(1)?.[0];
  const authInfoBytes = txRawFields.get(2)?.[0];
  const signatures = txRawFields.get(3) ?? [];
  if (!bodyBytes || !authInfoBytes || signatures.length !== 1 || signatures[0]!.length !== 64) {
    throw new SignedTxValidationError('Signed IBC TxRaw must contain body, authInfo, and one 64-byte signature');
  }

  const txBodyFields = parseProtoFields(bodyBytes);
  const msgs = txBodyFields.get(1) ?? [];
  if (msgs.length !== 1) {
    throw new SignedTxValidationError('Signed IBC tx must contain exactly one message');
  }

  const anyFields = parseProtoFields(msgs[0]!);
  const typeUrl = anyFields.get(1)?.[0] ? decoder.decode(anyFields.get(1)![0]) : '';
  const msgValue = anyFields.get(2)?.[0];
  if (typeUrl !== '/ibc.applications.transfer.v1.MsgTransfer' || !msgValue) {
    throw new SignedTxValidationError('Signed IBC tx message must be /ibc.applications.transfer.v1.MsgTransfer');
  }

  const msgFields = parseProtoFields(msgValue);
  const sourcePort = msgFields.get(1)?.[0] ? decoder.decode(msgFields.get(1)![0]) : '';
  const sourceChannel = msgFields.get(2)?.[0] ? decoder.decode(msgFields.get(2)![0]) : '';
  const tokenBytes = msgFields.get(3)?.[0];
  const sender = msgFields.get(4)?.[0] ? decoder.decode(msgFields.get(4)![0]) : '';
  const receiver = msgFields.get(5)?.[0] ? decoder.decode(msgFields.get(5)![0]) : '';

  if (sourcePort !== 'transfer' || sourceChannel !== params.expectedChannel) {
    throw new SignedTxValidationError('Signed IBC tx uses unexpected port or channel');
  }
  if (sender !== params.expectedSender || receiver !== params.expectedReceiver) {
    throw new SignedTxValidationError('Signed IBC tx sender or receiver does not match order');
  }
  if (!tokenBytes) {
    throw new SignedTxValidationError('Signed IBC tx missing token coin');
  }

  const coinFields = parseProtoFields(tokenBytes);
  const denom = coinFields.get(1)?.[0] ? decoder.decode(coinFields.get(1)![0]) : '';
  const amountStr = coinFields.get(2)?.[0] ? decoder.decode(coinFields.get(2)![0]) : '';
  if (denom !== params.expectedDenom || !/^\d+$/.test(amountStr)) {
    throw new SignedTxValidationError('Signed IBC tx token denom or amount is invalid');
  }
  const tokenAmount = BigInt(amountStr);
  if (tokenAmount <= 0n) {
    throw new SignedTxValidationError('Signed IBC tx amount must be positive');
  }
  return { tokenAmount };
}

/**
 * Broadcasts a validated user-signed Cosmos `TxRaw` to Injective mainnet LCD (`BROADCAST_MODE_SYNC`).
 */
export async function broadcastSignedInjectiveIbcTx(params: {
  signedTxBytesBase64: string;
  expectedSender: string;
  expectedReceiver: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
}): Promise<{ txHash: string; tokenAmount: bigint }> {
  const { signedTxBytesBase64, expectedSender, expectedReceiver, env, fetcher = fetch } = params;
  const { tokenAmount } = verifySignedInjectiveIbcTx({
    signedTxBytesBase64,
    expectedSender,
    expectedReceiver,
    expectedChannel: injectiveChannelToEarth(env),
    expectedDenom: injectiveUsdcBankDenom(env),
  });

  const res = await fetcher(`${injectiveLcdUrl(env)}/cosmos/tx/v1beta1/txs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      tx_bytes: signedTxBytesBase64.trim(),
      mode: 'BROADCAST_MODE_SYNC',
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    tx_response?: { code?: number; txhash?: string; raw_log?: string };
  };
  if (!res.ok) {
    throw new Error(`Injective LCD broadcast failed with HTTP ${res.status}`);
  }
  const code = body.tx_response?.code ?? 0;
  const txHash = body.tx_response?.txhash ?? '';
  if (code !== 0 || !txHash) {
    throw new Error(`Injective CheckTx rejected IBC transfer (code ${code})`);
  }
  return { txHash, tokenAmount };
}

/**
 * Checks whether an already-broadcast Injective IBC tx failed on-chain (`code != 0`).
 */
export async function checkInjectiveTxOutcome(params: {
  txHash: string;
  env: OnrampEnv;
  fetcher?: typeof fetch;
}): Promise<'pending' | 'committed' | 'failed'> {
  const { txHash, env, fetcher = fetch } = params;
  const res = await fetcher(
    `${injectiveLcdUrl(env)}/cosmos/tx/v1beta1/txs/${encodeURIComponent(txHash)}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
  );
  if (res.status === 404) {
    return 'pending';
  }
  if (!res.ok) {
    return 'pending';
  }
  const body = (await res.json().catch(() => ({}))) as { tx_response?: { code?: number } };
  if (!body.tx_response) return 'pending';
  return (body.tx_response.code ?? 0) === 0 ? 'committed' : 'failed';
}
