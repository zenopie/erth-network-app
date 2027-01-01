export type OnrampOrderStatus =
  | 'bridging_to_earth'
  | 'ready_for_ibc'
  | 'complete'
  | 'failed'
  | 'cancelled';

export type GasSponsorStatus = 'pending_stub' | 'skipped' | 'granted' | 'failed';
export type FeeGrantStatus = GasSponsorStatus;

export interface OnrampEnv {
  /** Max daily gas sponsorships across all users (default 100). */
  MAX_DAILY_GAS_SPONSORS?: string;
  EARTH_CHAIN_ID?: string;
  EARTH_LCD_URL?: string;
  EARTH_IBC_USDC_DENOM?: string;
  INJECTIVE_USDC_DENOM?: string;
  INJECTIVE_LCD_URL?: string;
  INJECTIVE_EVM_RPC_URL?: string;
  INJECTIVE_TO_EARTH_CHANNEL?: string;
  /** Optional non-custodial Injective INJ gas-dust sponsor for IBC MsgTransfer. */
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
  ONRAMP_SPONSOR_GUARD?: DurableObjectNamespace;
  ASSETS?: Fetcher;
}

export interface BridgeRoutePlan {
  strategy: 'two_leg_base_to_injective_then_ibc';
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

/**
 * Stored bridge order record. Legacy `base*` / `checkout*` fields are retained
 * strictly for JSON wire compatibility with existing Earth Wallet iOS clients.
 */
export interface OnrampOrderRecord {
  orderId: string;
  earthAddress: string;
  /** User-controlled EVM/Injective address (0x..., never custodial). */
  baseAddress: string;
  /** Unified user-controlled Injective (`inj1...`) address derived from `baseAddress`. */
  injectiveAddress?: string;
  earthChainId: string;
  amountUsd: string;
  initialBaseUsdcBaseUnits: string;
  initialBaseBlockNumber: string;
  peerVerifiedSettlement: boolean;
  settledUsdcAmount: string | null;
  preferredRail: string | null;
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
  bridgeRoute: BridgeRoutePlan | null;
  ibcTxHash?: string | null;
  ibcSentAmountUnits?: string | null;
  initialEarthUsdcBaseUnits?: string | null;
  feeGrantStatus: FeeGrantStatus;
  feeGrantTxHash: string | null;
  /** Internal flag preventing repeated Earth LCD/lock polls once feegrant outcome is settled. */
  feeGrantResolved?: boolean;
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
  preferredRail: string | null;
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
  preferredRail: string | null;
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
