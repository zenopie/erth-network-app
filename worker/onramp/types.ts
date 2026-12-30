export const ONRAMP_RAILS = [
  { id: 'venmo', label: 'Venmo' },
  { id: 'zelle', label: 'Zelle' },
  { id: 'cashapp', label: 'Cash App' },
  { id: 'paypal', label: 'PayPal' },
  { id: 'wise', label: 'Wise' },
  { id: 'revolut', label: 'Revolut' },
] as const;

export type OnrampRailId = (typeof ONRAMP_RAILS)[number]['id'];

export const ONRAMP_RAIL_IDS: readonly OnrampRailId[] = ONRAMP_RAILS.map((r) => r.id);

export function isOnrampRailId(value: unknown): value is OnrampRailId {
  return typeof value === 'string' && (ONRAMP_RAIL_IDS as readonly string[]).includes(value);
}

export type OnrampOrderStatus =
  | 'awaiting_payment'
  | 'settling_on_base'
  | 'ready_to_bridge'
  | 'bridging_to_earth'
  | 'ready_for_ibc'
  | 'complete'
  | 'failed'
  | 'cancelled';

export type GasSponsorStatus = 'pending_stub' | 'skipped' | 'granted' | 'failed';
export type FeeGrantStatus = GasSponsorStatus;

export interface OnrampEnv {
  /** Peer P2P swap web URL (defaults to https://app.peer.xyz/swap). No API key required. */
  PEER_SWAP_APP_URL?: string;
  BASE_RPC_URL?: string;
  /** Optional non-custodial Base ETH gas-dust sponsor (never holds user USDC). */
  BASE_GAS_SPONSOR_URL?: string;
  BASE_GAS_SPONSOR_AUTH_TOKEN?: string;
  BASE_GAS_SPONSOR_PRIVATE_KEY?: string;
  BASE_GAS_DRIP_WEI?: string;
  /** Max daily gas sponsorships across all users (default 100). */
  MAX_DAILY_GAS_SPONSORS?: string;
  SKIP_GO_API_KEY?: string;
  SKIP_GO_API_URL?: string;
  EARTH_CHAIN_ID?: string;
  EARTH_LCD_URL?: string;
  EARTH_IBC_USDC_DENOM?: string;
  EARTH_INJECTIVE_TREASURY_ADDRESS?: string;
  INJECTIVE_USDC_DENOM?: string;
  INJECTIVE_LCD_URL?: string;
  INJECTIVE_EVM_RPC_URL?: string;
  INJECTIVE_TO_EARTH_CHANNEL?: string;
  /** Optional non-custodial Injective INJ gas-dust sponsor for 2-leg IBC MsgTransfer. */
  INJECTIVE_GAS_SPONSOR_PRIVATE_KEY?: string;
  INJECTIVE_GAS_DRIP_WEI?: string;
  /** Optional non-custodial Earth x/feegrant uerth gas sponsor (never holds user USDC). */
  EARTH_FEEGRANT_SIGNER_URL?: string;
  EARTH_FEEGRANT_SIGNER_AUTH_TOKEN?: string;
  EARTH_FEEGRANT_GRANTER_PRIVATE_KEY?: string;
  EARTH_FEEGRANT_SPEND_LIMIT_UERTH?: string;
  EARTH_FEEGRANT_TTL_DAYS?: string;
  ONRAMP_APP_ORIGIN?: string;
  ONRAMP_ORDERS?: KVNamespace;
  ASSETS?: Fetcher;
}

export interface OnrampAmountSuggestion {
  suggestedAmount: string;
  percentDifference: string;
  rail: string;
  paymentAmount: string;
  paymentCurrency: string;
  tokenAmount: string;
}

export interface RailAvailability {
  rail: OnrampRailId;
  label: string;
  available: boolean;
  quoteCount: number;
  estimatedUsdc?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface OnrampAvailabilityResponse {
  amountUsd: string;
  available: boolean;
  availableRails: OnrampRailId[];
  rails: RailAvailability[];
  nearbySuggestions: {
    below: OnrampAmountSuggestion[];
    above: OnrampAmountSuggestion[];
  };
  liquidityMessage: string | null;
}

export interface CheckoutRequestBody {
  amountUsd: string | number;
  earthAddress: string;
  /** User-owned Base (8453) address derived on-device (`m/44'/60'/0'/0/0`). */
  baseAddress: string;
  preferredRail?: OnrampRailId;
}

export interface SkipGoRoutePlan {
  strategy: 'direct_base_to_earth' | 'two_leg_base_to_injective_then_ibc';
  sourceChainId: string;
  sourceAssetDenom: string;
  intermediateChainId: string;
  intermediateAssetDenom: string;
  destChainId: string;
  destAssetDenom: string;
  amountInBaseUnits: string;
  estimatedAmountOut: string | null;
  txCount: number;
  executionState: 'awaiting_user_signature' | 'submitted';
  note: string;
}

export interface UnsignedBaseTxPayload {
  to: string;
  data: string;
  value: string;
  gasLimit: string;
}

export interface PreparedBridgePayload {
  orderId: string;
  chainId: number;
  fromAddress: string;
  nonce: number;
  maxPriorityFeePerGas: string;
  maxFeePerGas: string;
  approveTx: UnsignedBaseTxPayload | null;
  bridgeTx: UnsignedBaseTxPayload;
  estimatedAmountOut: string | null;
  routeStrategy: SkipGoRoutePlan['strategy'];
}

export interface SubmitSignedBridgeRequestBody {
  signedApproveTxHex?: string | null;
  signedBridgeTxHex: string;
}

export interface PreparedIbcTransferPayload {
  orderId: string;
  chainId: string;
  sourcePort: string;
  sourceChannel: string;
  tokenDenom: string;
  tokenAmount: string;
  sender: string;
  receiver: string;
  accountNumber: string;
  sequence: string;
  gasLimit: string;
  feeAmountInj: string;
  timeoutTimestampNs: string;
}

export interface SubmitSignedIbcRequestBody {
  signedTxBytesBase64: string;
}

export interface BridgeTransferLeg {
  kind: 'cctp' | 'ibc' | 'transfer';
  fromChainId: string;
  toChainId: string;
  state: string;
  sendTxHash: string | null;
  receiveTxHash: string | null;
}

export interface OnrampOrderRecord {
  orderId: string;
  earthAddress: string;
  /** User-controlled Base (8453) settlement address (never custodial). */
  baseAddress: string;
  /** Unified user-controlled Injective (`inj1...`) address derived from `baseAddress`. */
  injectiveAddress?: string;
  earthChainId: string;
  amountUsd: string;
  /** Base USDC base-unit snapshot (6 decimals) recorded before P2P swap starts. */
  initialBaseUsdcBaseUnits: string;
  /** Base block number snapshot at checkout creation (used to verify Peer Escrow Transfer logs). */
  initialBaseBlockNumber: string;
  /** True only when Base USDC arrival was verified as a Peer Escrow/Orchestrator Transfer log. */
  peerVerifiedSettlement: boolean;
  settledUsdcAmount: string | null;
  preferredRail: OnrampRailId | null;
  status: OnrampOrderStatus;
  checkoutUrl: string;
  embeddedCheckoutUrl: string;
  baseSettlementTxHash: string | null;
  baseGasSponsorStatus: GasSponsorStatus;
  baseGasSponsorTxHash: string | null;
  injectiveGasSponsorStatus?: GasSponsorStatus;
  injectiveGasSponsorTxHash?: string | null;
  bridgeApproveTxHash: string | null;
  bridgeTxHash: string | null;
  bridgeState: string | null;
  bridgeTransfers: BridgeTransferLeg[];
  bridgeRoute: SkipGoRoutePlan | null;
  ibcTxHash?: string | null;
  ibcSentAmountUnits?: string | null;
  initialEarthUsdcBaseUnits?: string | null;
  feeGrantStatus: FeeGrantStatus;
  feeGrantTxHash: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OnrampOrderPublicView {
  orderId: string;
  earthAddress: string;
  baseAddress: string;
  injectiveAddress: string | null;
  earthChainId: string;
  amountUsd: string;
  settledUsdcAmount: string | null;
  preferredRail: OnrampRailId | null;
  status: OnrampOrderStatus;
  statusLabel: string;
  baseSettlementTxHash: string | null;
  baseGasSponsorStatus: GasSponsorStatus;
  baseGasSponsorTxHash: string | null;
  injectiveGasSponsorStatus: GasSponsorStatus | null;
  injectiveGasSponsorTxHash: string | null;
  bridgeApproveTxHash: string | null;
  bridgeTxHash: string | null;
  bridgeState: string | null;
  bridgeTransfers: BridgeTransferLeg[];
  ibcTxHash: string | null;
  feeGrantStatus: FeeGrantStatus;
  feeGrantTxHash: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OnrampRecoveryResponse {
  activeOrder: OnrampOrderPublicView | null;
  activeSession: CheckoutResponse | null;
  recentOrders: OnrampOrderPublicView[];
  liveBaseUsdcBalance: string;
  hasUnbridgedBaseUsdc: boolean;
  liveInjectiveUsdcBalance: string;
  hasUnbridgedInjectiveUsdc: boolean;
}

export interface RecoverBaseUsdcResponse {
  session: CheckoutResponse;
  snapshot: OnrampOrderPublicView;
}

export interface CheckoutResponse {
  orderId: string;
  earthAddress: string;
  baseAddress: string;
  amountUsd: string;
  status: OnrampOrderStatus;
  checkoutUrl: string;
  embeddedCheckoutUrl: string;
  preferredRail: OnrampRailId | null;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export function statusLabelFor(status: OnrampOrderStatus): string {
  switch (status) {
    case 'awaiting_payment':
      return 'Awaiting P2P swap';
    case 'settling_on_base':
      return 'Settling on Base';
    case 'ready_to_bridge':
      return 'Ready to sign bridge';
    case 'bridging_to_earth':
      return 'Bridging to Earth Network';
    case 'ready_for_ibc':
      return 'Ready for IBC transfer';
    case 'complete':
      return 'Complete';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function toPublicOrderView(order: OnrampOrderRecord): OnrampOrderPublicView {
  return {
    orderId: order.orderId,
    earthAddress: order.earthAddress,
    baseAddress: order.baseAddress,
    injectiveAddress: order.injectiveAddress ?? null,
    earthChainId: order.earthChainId,
    amountUsd: order.amountUsd,
    settledUsdcAmount: order.settledUsdcAmount,
    preferredRail: order.preferredRail,
    status: order.status,
    statusLabel: statusLabelFor(order.status),
    baseSettlementTxHash: order.baseSettlementTxHash,
    baseGasSponsorStatus: order.baseGasSponsorStatus,
    baseGasSponsorTxHash: order.baseGasSponsorTxHash ?? null,
    injectiveGasSponsorStatus: order.injectiveGasSponsorStatus ?? null,
    injectiveGasSponsorTxHash: order.injectiveGasSponsorTxHash ?? null,
    bridgeApproveTxHash: order.bridgeApproveTxHash ?? null,
    bridgeTxHash: order.bridgeTxHash,
    bridgeState: order.bridgeState,
    bridgeTransfers: Array.isArray(order.bridgeTransfers) ? order.bridgeTransfers : [],
    ibcTxHash: order.ibcTxHash ?? null,
    feeGrantStatus: order.feeGrantStatus,
    feeGrantTxHash: order.feeGrantTxHash,
    errorCode: order.errorCode,
    errorMessage: order.errorMessage,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
