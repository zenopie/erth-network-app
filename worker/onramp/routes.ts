import { bech32 } from '@scure/base';
import { maybeGrantFirstTimeEarthGas } from './feegrant';
import {
  BridgeConfigError,
  SignedTxValidationError,
  broadcastSignedInjectiveIbcTx,
  buildUnsignedInjectiveIbcForUser,
  checkInjectiveTxOutcome,
  evmAddressToInjectiveAddress,
  getEarthIbcUsdcBalance,
  getInjectiveUsdcBalance,
  injectiveChannelToEarth,
  injectiveUsdcBankDenom,
  maybeSponsorInjectiveGasDust,
} from './injectiveIbc';
import { createOnrampStore, type OnrampStore } from './store';
import {
  toPublicOrderView,
  type ApiErrorBody,
  type CheckoutResponse,
  type OnrampEnv,
  type OnrampOrderRecord,
  type OnrampRecoveryResponse,
  type RecoverBaseUsdcResponse,
  type SubmitSignedIbcRequestBody,
} from './types';

const DEFAULT_EARTH_CHAIN_ID = 'earth-4';
const INJECTIVE_CHAIN_ID = 'injective-1';
const MAX_USD_AMOUNT = 10_000;
const MAX_REQUEST_BYTES = 16_384;
const DEFAULT_MAX_DAILY_GAS_SPONSORS = 100;
const INJECTIVE_SPONSOR_COOLDOWN_SECONDS = 86_400; // At most 1 INJ dust drip per address per 24h

const EVM_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const ORDER_ID_PATTERN =
  /^p2p_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface OnrampRouteDependencies {
  store?: OnrampStore;
  fetcher?: typeof fetch;
  readInjectiveUsdcBalance?: (baseAddress: string) => Promise<bigint>;
  readEarthUsdcBalance?: (earthAddress: string) => Promise<bigint>;
  nowMs?: () => number;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
): Response {
  const payload: ApiErrorBody = {
    error: details ? { code, message, details } : { code, message },
  };
  return jsonResponse(payload, status);
}

function isValidEarthAddress(address: string): boolean {
  const trimmed = address.trim();
  if (!trimmed.startsWith('earth1') || trimmed !== trimmed.toLowerCase()) {
    return false;
  }
  try {
    const decoded = bech32.decode(trimmed as `${string}1${string}`);
    if (decoded.prefix !== 'earth') {
      return false;
    }
    const bytes = bech32.fromWords(decoded.words);
    return bytes.length === 20 || bytes.length === 32;
  } catch {
    return false;
  }
}

function isValidEvmAddress(address: string): boolean {
  return EVM_ADDRESS_PATTERN.test(address.trim());
}

function parseValidatedOrderId(rawSegment: string): string | null {
  try {
    const decoded = decodeURIComponent(rawSegment).trim();
    return ORDER_ID_PATTERN.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function formatUsdcUnits(units: bigint): string {
  const whole = units / 1_000_000n;
  const frac = ((units % 1_000_000n) / 10_000n).toString().padStart(2, '0');
  return `${whole.toString()}.${frac}`;
}

function usdcDecimalToBaseUnits(amountUsd: string): string {
  const trimmed = amountUsd.trim().replace(/^\$/, '');
  if (!/^\d+(?:\.\d{1,6})?$/.test(trimmed)) {
    throw new Error(`Invalid USDC amount: "${amountUsd}"`);
  }
  const [wholePart, fracPart = ''] = trimmed.split('.');
  const paddedFrac = (fracPart + '000000').slice(0, 6);
  const units = BigInt(wholePart!) * 1_000_000n + BigInt(paddedFrac);
  if (units <= 0n) {
    throw new Error('USDC amount must be greater than zero');
  }
  return units.toString();
}

function utcDayString(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function maxDailyGasSponsors(env: OnrampEnv): number {
  const raw = env.MAX_DAILY_GAS_SPONSORS?.trim();
  if (!raw) return DEFAULT_MAX_DAILY_GAS_SPONSORS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_MAX_DAILY_GAS_SPONSORS;
  return Math.min(parsed, 1_000);
}

async function readBoundedJson<T>(request: Request): Promise<T | Response> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_REQUEST_BYTES) {
      return errorResponse(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds maximum allowed size.');
    }
  }
  const text = await request.text();
  if (text.length > MAX_REQUEST_BYTES) {
    return errorResponse(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds maximum allowed size.');
  }
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return errorResponse(400, 'INVALID_JSON', 'Request body must be a JSON object.');
    }
    return parsed as T;
  } catch {
    return errorResponse(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  }
}

function isTerminalStatus(status: OnrampOrderRecord['status']): boolean {
  return status === 'complete' || status === 'failed' || status === 'cancelled';
}

function toCheckoutSession(order: OnrampOrderRecord): CheckoutResponse {
  return {
    orderId: order.orderId,
    earthAddress: order.earthAddress,
    baseAddress: order.baseAddress,
    amountUsd: order.amountUsd,
    status: order.status,
    checkoutUrl: order.checkoutUrl,
    embeddedCheckoutUrl: order.embeddedCheckoutUrl,
    preferredRail: order.preferredRail,
  };
}

async function maybeSponsorEarthFeeGrantAfterCommittedIbc(params: {
  order: OnrampOrderRecord;
  store: OnrampStore;
  env: OnrampEnv;
  fetcher: typeof fetch;
  nowMs: number;
}): Promise<boolean> {
  const { order, store, env, fetcher, nowMs } = params;
  const dailyCap = maxDailyGasSponsors(env);
  if (dailyCap <= 0 || order.feeGrantStatus === 'granted' || order.feeGrantResolved) {
    return false;
  }
  const utcDay = utcDayString(nowMs);
  const leaseId = crypto.randomUUID();
  const earthReserved = await store
    .tryReserveSponsorSlot({
      kind: 'earth',
      address: order.earthAddress,
      orderId: order.orderId,
      leaseId,
      utcDay,
      dailyCap,
      oncePerAddress: true,
    })
    .catch(() => false);
  if (!earthReserved) {
    return false;
  }
  let broadcastSent = false;
  let updated = false;
  try {
    const grant = await maybeGrantFirstTimeEarthGas({
      earthAddress: order.earthAddress,
      earthChainId: order.earthChainId,
      env,
      fetcher,
    });
    const prevStatus = order.feeGrantStatus;
    const prevTxHash = order.feeGrantTxHash;
    const prevResolved = Boolean(order.feeGrantResolved);
    order.feeGrantStatus = grant.status;
    order.feeGrantTxHash = grant.txHash;
    if (
      grant.status === 'granted' ||
      grant.status === 'skipped' ||
      grant.status === 'pending_stub'
    ) {
      order.feeGrantResolved = true;
    }
    updated =
      order.feeGrantStatus !== prevStatus ||
      order.feeGrantTxHash !== prevTxHash ||
      Boolean(order.feeGrantResolved) !== prevResolved;
    if (grant.status === 'granted') {
      broadcastSent = true;
      await store
        .commitSponsorSlot({
          kind: 'earth',
          address: order.earthAddress,
          orderId: order.orderId,
          leaseId,
          utcDay,
        })
        .catch((commitErr) => {
          console.warn(
            '[ibc-bridge] Earth sponsor slot commit failed after broadcast:',
            commitErr instanceof Error ? commitErr.name : String(commitErr),
          );
        });
    }
  } catch (grantErr) {
    console.warn(
      '[ibc-bridge] Earth x/feegrant sponsor failed after committed IBC tx:',
      grantErr instanceof Error ? grantErr.name : String(grantErr),
    );
  } finally {
    if (!broadcastSent) {
      await store
        .releaseSponsorSlot('earth', order.earthAddress, order.orderId, leaseId)
        .catch(() => {});
    }
  }
  return updated;
}

/**
 * Refreshes an in-flight Injective -> Earth IBC transfer by checking both the
 * Earth Network canonical IBC USDC balance delta and the Injective tx receipt.
 */
async function refreshOrderProgress(
  order: OnrampOrderRecord,
  store: OnrampStore,
  env: OnrampEnv,
  deps: OnrampRouteDependencies,
): Promise<OnrampOrderRecord> {
  const fetcher = deps.fetcher ?? fetch;
  const nowMs = deps.nowMs?.() ?? Date.now();

  if (order.status === 'bridging_to_earth' && order.ibcTxHash) {
    try {
      const [currentEarthUnits, injTxOutcome] = await Promise.all([
        deps.readEarthUsdcBalance
          ? deps.readEarthUsdcBalance(order.earthAddress)
          : getEarthIbcUsdcBalance({ earthAddress: order.earthAddress, env, fetcher }),
        checkInjectiveTxOutcome({ txHash: order.ibcTxHash, env, fetcher }),
      ]);
      const initialEarthUnits = BigInt(order.initialEarthUsdcBaseUnits ?? '0');
      const expectedIbcUnits = BigInt(order.ibcSentAmountUnits ?? '0');
      const arrivedDelta =
        currentEarthUnits > initialEarthUnits ? currentEarthUnits - initialEarthUnits : 0n;

      if (injTxOutcome === 'failed') {
        order.status = 'failed';
        order.bridgeState = 'IBC_TX_FAILED';
        order.errorCode = 'IBC_TX_FAILED';
        order.errorMessage =
          'The Injective → Earth IBC transaction failed on-chain. Your USDC.inj remains in your Injective wallet.';
        order.updatedAt = new Date(nowMs).toISOString();
        await store.putOrder(order);
      } else {
        let dirty = false;
        if (injTxOutcome === 'committed') {
          const granted = await maybeSponsorEarthFeeGrantAfterCommittedIbc({
            order,
            store,
            env,
            fetcher,
            nowMs,
          });
          if (granted) dirty = true;
        }
        if (arrivedDelta > 0n && (expectedIbcUnits === 0n || arrivedDelta >= expectedIbcUnits)) {
          order.status = 'complete';
          order.bridgeState = 'IBC_COMPLETED_SUCCESS';
          order.bridgeTransfers = [
            {
              kind: 'ibc',
              fromChainId: INJECTIVE_CHAIN_ID,
              toChainId: order.earthChainId,
              state: 'TRANSFER_SUCCESS',
              sendTxHash: order.ibcTxHash,
              receiveTxHash: null,
            },
          ];
          dirty = true;
        }
        if (dirty) {
          order.updatedAt = new Date(nowMs).toISOString();
          await store.putOrder(order);
        }
      }
    } catch (err) {
      console.warn('[ibc-bridge] Earth IBC finality poll failed:', err instanceof Error ? err.name : String(err));
    }
  }

  return order;
}

async function handleGetOrderStatus(
  orderId: string,
  env: OnrampEnv,
  deps: OnrampRouteDependencies,
): Promise<Response> {
  const store = deps.store ?? createOnrampStore(env.ONRAMP_ORDERS, env.ONRAMP_SPONSOR_GUARD);
  const order = await store.getOrder(orderId);
  if (!order) {
    return errorResponse(404, 'ORDER_NOT_FOUND', `Bridge order "${orderId}" was not found.`);
  }
  const refreshed = await refreshOrderProgress(order, store, env, deps);
  return jsonResponse(toPublicOrderView(refreshed), 200);
}

/**
 * Queries live Injective `USDC.inj` balance and recovers any active in-flight
 * IBC transfer for an `(earthAddress, baseAddress)` pair.
 */
async function handleRecoverSession(
  url: URL,
  env: OnrampEnv,
  deps: OnrampRouteDependencies,
): Promise<Response> {
  const earthAddress = url.searchParams.get('earthAddress')?.trim() ?? '';
  const baseAddress = url.searchParams.get('baseAddress')?.trim() ?? '';

  if (!isValidEarthAddress(earthAddress)) {
    return errorResponse(
      400,
      'INVALID_EARTH_ADDRESS',
      'Provide a valid Earth Network address (earth1... with valid Bech32 checksum).',
    );
  }
  if (!isValidEvmAddress(baseAddress)) {
    return errorResponse(
      400,
      'INVALID_BASE_ADDRESS',
      'Provide a valid Injective EVM address (0x...).',
    );
  }

  const store = deps.store ?? createOnrampStore(env.ONRAMP_ORDERS, env.ONRAMP_SPONSOR_GUARD);
  const fetcher = deps.fetcher ?? fetch;
  const orderIds = await store.listWalletOrderIds(earthAddress, baseAddress);

  const loadedOrders: OnrampOrderRecord[] = [];
  for (const id of orderIds) {
    const rec = await store.getOrder(id);
    if (
      rec &&
      rec.earthAddress === earthAddress &&
      rec.baseAddress.toLowerCase() === baseAddress.toLowerCase()
    ) {
      loadedOrders.push(rec);
    }
  }

  let activeRecord: OnrampOrderRecord | null = null;
  for (const rec of loadedOrders) {
    if (!isTerminalStatus(rec.status) && rec.ibcTxHash) {
      const updated = await refreshOrderProgress(rec, store, env, deps);
      if (!isTerminalStatus(updated.status)) {
        activeRecord = updated;
        break;
      }
    }
  }

  let liveInjectiveUnits = 0n;
  try {
    liveInjectiveUnits = deps.readInjectiveUsdcBalance
      ? await deps.readInjectiveUsdcBalance(baseAddress)
      : await getInjectiveUsdcBalance({ userBaseAddress: baseAddress, env, fetcher });
  } catch (err) {
    console.warn('[ibc-bridge] Live Injective USDC balance query failed:', err instanceof Error ? err.name : String(err));
  }

  const hasUnbridgedInjectiveUsdc =
    !(activeRecord?.status === 'bridging_to_earth' && Boolean(activeRecord?.ibcTxHash)) &&
    liveInjectiveUnits >= 1_000_000n;

  const response: OnrampRecoveryResponse = {
    activeOrder: activeRecord ? toPublicOrderView(activeRecord) : null,
    activeSession: activeRecord ? toCheckoutSession(activeRecord) : null,
    recentOrders: loadedOrders.map(toPublicOrderView),
    liveBaseUsdcBalance: '0.00',
    hasUnbridgedBaseUsdc: false,
    liveInjectiveUsdcBalance: formatUsdcUnits(liveInjectiveUnits),
    hasUnbridgedInjectiveUsdc,
  };
  return jsonResponse(response, 200);
}

/**
 * Starts a direct Injective -> Earth IBC transfer order for canonical `USDC.inj`
 * in the user's unified Injective wallet, sponsoring one-time INJ gas dust and
 * first-time Earth `x/feegrant` if needed.
 */
async function handleStartInjectiveIbcBridge(
  request: Request,
  env: OnrampEnv,
  deps: OnrampRouteDependencies,
): Promise<Response> {
  const parsed = await readBoundedJson<{ earthAddress?: string; baseAddress?: string }>(request);
  if (parsed instanceof Response) {
    return parsed;
  }
  const earthAddress = typeof parsed.earthAddress === 'string' ? parsed.earthAddress.trim() : '';
  const baseAddress = typeof parsed.baseAddress === 'string' ? parsed.baseAddress.trim() : '';
  if (!isValidEarthAddress(earthAddress)) {
    return errorResponse(
      400,
      'INVALID_EARTH_ADDRESS',
      'Provide a valid Earth Network address (earth1... with valid Bech32 checksum).',
    );
  }
  if (!isValidEvmAddress(baseAddress)) {
    return errorResponse(
      400,
      'INVALID_BASE_ADDRESS',
      'Provide a valid Injective EVM address (0x...).',
    );
  }

  let ibcChannel: string;
  try {
    ibcChannel = injectiveChannelToEarth(env);
  } catch (err) {
    if (err instanceof BridgeConfigError) {
      return errorResponse(503, 'BRIDGE_CHANNEL_UNCONFIGURED', err.message);
    }
    throw err;
  }

  const fetcher = deps.fetcher ?? fetch;
  let currentInjBalance = 0n;
  try {
    currentInjBalance = deps.readInjectiveUsdcBalance
      ? await deps.readInjectiveUsdcBalance(baseAddress)
      : await getInjectiveUsdcBalance({ userBaseAddress: baseAddress, env, fetcher });
  } catch (err) {
    console.warn('[ibc-bridge] Injective USDC balance query failed:', err instanceof Error ? err.name : String(err));
    return errorResponse(
      502,
      'INJECTIVE_RPC_ERROR',
      'Unable to read your Injective USDC balance right now. Please try again.',
    );
  }

  if (currentInjBalance < 1_000_000n) {
    return errorResponse(
      409,
      'NO_INJECTIVE_USDC_TO_RECOVER',
      'No bridgeable USDC.inj (>= $1.00) was found in your Injective wallet.',
    );
  }

  const store = deps.store ?? createOnrampStore(env.ONRAMP_ORDERS, env.ONRAMP_SPONSOR_GUARD);
  const maxBridgeUnits = BigInt(MAX_USD_AMOUNT) * 1_000_000n;
  const bridgeUnits = currentInjBalance > maxBridgeUnits ? maxBridgeUnits : currentInjBalance;
  const bridgeAmountUsd = formatUsdcUnits(bridgeUnits);
  const earthChainId = env.EARTH_CHAIN_ID?.trim() || DEFAULT_EARTH_CHAIN_ID;
  const origin = (env.ONRAMP_APP_ORIGIN?.trim() || 'https://pay.erth.network').replace(/\/$/, '');

  const nowMs = deps.nowMs?.() ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const orderId = `p2p_${crypto.randomUUID()}`;
  const record: OnrampOrderRecord = {
    orderId,
    earthAddress,
    baseAddress,
    injectiveAddress: evmAddressToInjectiveAddress(baseAddress),
    earthChainId,
    amountUsd: bridgeAmountUsd,
    initialBaseUsdcBaseUnits: '0',
    initialBaseBlockNumber: '0',
    peerVerifiedSettlement: false,
    settledUsdcAmount: bridgeAmountUsd,
    preferredRail: null,
    status: 'ready_for_ibc',
    checkoutUrl: origin,
    embeddedCheckoutUrl: origin,
    baseSettlementTxHash: null,
    baseGasSponsorStatus: 'skipped',
    baseGasSponsorTxHash: null,
    injectiveGasSponsorStatus: 'skipped',
    injectiveGasSponsorTxHash: null,
    bridgeApproveTxHash: null,
    bridgeTxHash: null,
    bridgeState: 'READY_FOR_IBC',
    bridgeTransfers: [],
    bridgeRoute: {
      strategy: 'two_leg_base_to_injective_then_ibc',
      sourceChainId: INJECTIVE_CHAIN_ID,
      sourceAssetDenom: injectiveUsdcBankDenom(env),
      intermediateChainId: INJECTIVE_CHAIN_ID,
      intermediateAssetDenom: injectiveUsdcBankDenom(env),
      destChainId: earthChainId,
      destAssetDenom: env.EARTH_IBC_USDC_DENOM?.trim() || '',
      amountInBaseUnits: bridgeUnits.toString(),
      estimatedAmountOut: bridgeUnits.toString(),
      txCount: 1,
      executionState: 'awaiting_user_signature',
      note: `Direct Injective → Earth IBC transfer over ${ibcChannel}.`,
    },
    ibcTxHash: null,
    ibcSentAmountUnits: null,
    initialEarthUsdcBaseUnits: null,
    feeGrantStatus: 'skipped',
    feeGrantTxHash: null,
    errorCode: null,
    errorMessage: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Sponsor one-time Injective INJ dust (~0.0008 INJ) whenever a wallet holding
  // >= $1.00 canonical USDC.inj is low on INJ gas (< 0.0003 INJ), guarded by an
  // atomic DO sponsor slot (global daily cap + 24h per-address cooldown + broadcast serialization).
  // Earth x/feegrant is deferred until `handleSubmitSignedIbc` broadcasts a verified
  // user-signed IBC MsgTransfer to `earthAddress`, preventing unauthenticated feegrant drains.
  const utcDay = utcDayString(nowMs);
  const dailyCap = maxDailyGasSponsors(env);
  if (dailyCap > 0) {
    const injLeaseId = crypto.randomUUID();
    const injReserved = await store
      .tryReserveSponsorSlot({
        kind: 'injective',
        address: baseAddress,
        orderId,
        leaseId: injLeaseId,
        utcDay,
        dailyCap,
        oncePerAddress: false,
        cooldownSeconds: INJECTIVE_SPONSOR_COOLDOWN_SECONDS,
      })
      .catch(() => false);
    if (injReserved) {
      let broadcastSent = false;
      try {
        const drip = await maybeSponsorInjectiveGasDust({
          userBaseAddress: baseAddress,
          env,
          fetcher,
        });
        record.injectiveGasSponsorStatus = drip.status;
        record.injectiveGasSponsorTxHash = drip.txHash;
        if (drip.status === 'granted') {
          broadcastSent = true;
          await store
            .commitSponsorSlot({
              kind: 'injective',
              address: baseAddress,
              orderId,
              leaseId: injLeaseId,
              utcDay,
            })
            .catch((commitErr) => {
              console.warn(
                '[ibc-bridge] Injective sponsor slot commit failed after broadcast:',
                commitErr instanceof Error ? commitErr.name : String(commitErr),
              );
            });
        }
      } catch (dripErr) {
        console.warn(
          '[ibc-bridge] Injective gas dust sponsor failed:',
          dripErr instanceof Error ? dripErr.name : String(dripErr),
        );
      } finally {
        if (!broadcastSent) {
          await store
            .releaseSponsorSlot('injective', baseAddress, orderId, injLeaseId)
            .catch(() => {});
        }
      }
    }
  }

  await store.putOrder(record);
  const payload: RecoverBaseUsdcResponse = {
    session: toCheckoutSession(record),
    snapshot: toPublicOrderView(record),
  };
  return jsonResponse(payload, 201);
}

async function handlePrepareIbc(
  orderId: string,
  env: OnrampEnv,
  deps: OnrampRouteDependencies,
): Promise<Response> {
  const store = deps.store ?? createOnrampStore(env.ONRAMP_ORDERS, env.ONRAMP_SPONSOR_GUARD);
  const order = await store.getOrder(orderId);
  if (!order) {
    return errorResponse(404, 'ORDER_NOT_FOUND', `Bridge order "${orderId}" was not found.`);
  }
  if (order.status !== 'ready_for_ibc') {
    return errorResponse(
      409,
      'ORDER_NOT_READY_FOR_IBC',
      `Order "${orderId}" is in status "${order.status}" and cannot prepare an IBC transfer right now.`,
    );
  }

  const fetcher = deps.fetcher ?? fetch;
  try {
    const baseUnits = BigInt(usdcDecimalToBaseUnits(order.settledUsdcAmount ?? order.amountUsd));
    const maxAmountUnits = (baseUnits * 101n) / 100n;
    const prepared = await buildUnsignedInjectiveIbcForUser({
      orderId: order.orderId,
      userBaseAddress: order.baseAddress,
      earthAddress: order.earthAddress,
      maxAmountUnits,
      env,
      fetcher,
      nowMs: deps.nowMs?.(),
    });
    return jsonResponse(prepared, 200);
  } catch (err) {
    if (err instanceof BridgeConfigError) {
      return errorResponse(503, 'BRIDGE_CHANNEL_UNCONFIGURED', err.message);
    }
    console.warn('[ibc-bridge] prepare-ibc failed:', err instanceof Error ? err.name : String(err));
    return errorResponse(
      502,
      'IBC_PREPARE_FAILED',
      'Unable to prepare the Injective → Earth IBC transfer right now. Please wait a few seconds and retry.',
    );
  }
}

async function handleSubmitSignedIbc(
  orderId: string,
  request: Request,
  env: OnrampEnv,
  deps: OnrampRouteDependencies,
): Promise<Response> {
  const parsed = await readBoundedJson<Partial<SubmitSignedIbcRequestBody>>(request);
  if (parsed instanceof Response) {
    return parsed;
  }
  const store = deps.store ?? createOnrampStore(env.ONRAMP_ORDERS, env.ONRAMP_SPONSOR_GUARD);
  const order = await store.getOrder(orderId);
  if (!order) {
    return errorResponse(404, 'ORDER_NOT_FOUND', `Bridge order "${orderId}" was not found.`);
  }
  if (order.ibcTxHash && (order.status === 'bridging_to_earth' || order.status === 'complete')) {
    return jsonResponse(toPublicOrderView(order), 200);
  }
  if (order.status !== 'ready_for_ibc') {
    return errorResponse(
      409,
      'ORDER_NOT_READY_FOR_IBC',
      `Order "${orderId}" cannot submit an IBC transfer from status "${order.status}".`,
    );
  }
  if (typeof parsed.signedTxBytesBase64 !== 'string' || !parsed.signedTxBytesBase64.trim()) {
    return errorResponse(
      400,
      'MISSING_SIGNED_IBC_TX',
      'Provide a base64-encoded signed Injective Cosmos TxRaw.',
    );
  }

  const fetcher = deps.fetcher ?? fetch;
  const expectedSender = order.injectiveAddress ?? evmAddressToInjectiveAddress(order.baseAddress);

  let initialEarthUnits = 0n;
  try {
    initialEarthUnits = deps.readEarthUsdcBalance
      ? await deps.readEarthUsdcBalance(order.earthAddress)
      : await getEarthIbcUsdcBalance({ earthAddress: order.earthAddress, env, fetcher });
  } catch (err) {
    console.warn('[ibc-bridge] Earth pre-IBC balance snapshot failed:', err instanceof Error ? err.name : String(err));
  }

  try {
    const nowMs = deps.nowMs?.() ?? Date.now();
    const { txHash, tokenAmount } = await broadcastSignedInjectiveIbcTx({
      signedTxBytesBase64: parsed.signedTxBytesBase64,
      expectedSender,
      expectedReceiver: order.earthAddress,
      env,
      fetcher,
      nowMs,
    });

    const nowIso = new Date(nowMs).toISOString();
    order.status = 'bridging_to_earth';
    order.ibcTxHash = txHash;
    order.ibcSentAmountUnits = tokenAmount.toString();
    order.initialEarthUsdcBaseUnits = initialEarthUnits.toString();
    order.bridgeState = 'IBC_SUBMITTED';
    order.bridgeTransfers = [
      {
        kind: 'ibc',
        fromChainId: INJECTIVE_CHAIN_ID,
        toChainId: order.earthChainId,
        state: 'TRANSFER_PENDING',
        sendTxHash: txHash,
        receiveTxHash: null,
      },
    ];
    order.errorCode = null;
    order.errorMessage = null;
    order.updatedAt = nowIso;

    // Wait briefly for Injective DeliverTx finality (~0.65s blocks) before granting
    // Earth x/feegrant so CheckTx-only / DeliverTx-reverting txs cannot farm feegrants.
    // If still pending after ~3.5s, `refreshOrderProgress` grants it once committed.
    let injOutcome: 'pending' | 'committed' | 'failed' = 'pending';
    for (let attempt = 0; attempt < 5; attempt++) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
      injOutcome = await checkInjectiveTxOutcome({ txHash, env, fetcher }).catch(
        () => 'pending' as const,
      );
      if (injOutcome !== 'pending') break;
    }

    if (injOutcome === 'failed') {
      order.status = 'failed';
      order.bridgeState = 'IBC_TX_FAILED';
      order.errorCode = 'IBC_TX_FAILED';
      order.errorMessage =
        'The Injective → Earth IBC transaction failed on-chain. Your USDC.inj remains in your Injective wallet.';
      order.updatedAt = new Date(deps.nowMs?.() ?? Date.now()).toISOString();
    } else if (injOutcome === 'committed') {
      await maybeSponsorEarthFeeGrantAfterCommittedIbc({
        order,
        store,
        env,
        fetcher,
        nowMs,
      });
    }

    await store.putOrder(order);

    return jsonResponse(toPublicOrderView(order), 200);
  } catch (err) {
    if (err instanceof BridgeConfigError) {
      return errorResponse(503, 'BRIDGE_CHANNEL_UNCONFIGURED', err.message);
    }
    if (err instanceof SignedTxValidationError) {
      return errorResponse(400, 'INVALID_SIGNED_IBC_TX', err.message);
    }
    console.warn('[ibc-bridge] Injective IBC broadcast failed:', err instanceof Error ? err.name : String(err));
    return errorResponse(
      502,
      'IBC_BROADCAST_FAILED',
      'Unable to broadcast your signed Injective IBC transfer right now. Please try again.',
    );
  }
}

export async function handleOnrampRequest(
  request: Request,
  env: OnrampEnv,
  deps: OnrampRouteDependencies = {},
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'GET' && path === '/api/onramp/recovery') {
      return await handleRecoverSession(url, env, deps);
    }

    if (request.method === 'POST' && path === '/api/onramp/recover-injective-usdc') {
      return await handleStartInjectiveIbcBridge(request, env, deps);
    }

    const prepareIbcMatch = /^\/api\/onramp\/orders\/([^/]+)\/prepare-ibc$/.exec(path);
    if (request.method === 'POST' && prepareIbcMatch) {
      const orderId = parseValidatedOrderId(prepareIbcMatch[1]!);
      if (!orderId) {
        return errorResponse(400, 'INVALID_ORDER_ID', 'Invalid bridge order ID format.');
      }
      return await handlePrepareIbc(orderId, env, deps);
    }

    const submitIbcMatch = /^\/api\/onramp\/orders\/([^/]+)\/ibc-tx$/.exec(path);
    if (request.method === 'POST' && submitIbcMatch) {
      const orderId = parseValidatedOrderId(submitIbcMatch[1]!);
      if (!orderId) {
        return errorResponse(400, 'INVALID_ORDER_ID', 'Invalid bridge order ID format.');
      }
      return await handleSubmitSignedIbc(orderId, request, env, deps);
    }

    const orderMatch = /^\/api\/onramp\/orders\/([^/]+)$/.exec(path);
    if (request.method === 'GET' && orderMatch) {
      const orderId = parseValidatedOrderId(orderMatch[1]!);
      if (!orderId) {
        return errorResponse(400, 'INVALID_ORDER_ID', 'Invalid bridge order ID format.');
      }
      return await handleGetOrderStatus(orderId, env, deps);
    }

    return errorResponse(404, 'NOT_FOUND', `Unknown bridge route: ${request.method} ${path}`);
  } catch (err) {
    console.error('[ibc-bridge] Unhandled error:', err);
    return errorResponse(500, 'INTERNAL_ERROR', 'Internal server error.');
  }
}
