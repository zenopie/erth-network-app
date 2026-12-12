// Earth chain connection settings (read-only web interface).
//
// Earth is a sovereign Cosmos SDK chain with a public layer and a private one.
// This site is strictly read-only: it never connects a wallet, never signs
// transactions, and never queries per-user state. All private actions live in
// the Earth Wallet mobile app.

const isDev = import.meta.env.DEV;

export const EARTH_LCD_URL = isDev
  ? "/lcd"
  : (import.meta.env.VITE_EARTH_LCD ?? "https://lcd.erth.network");

export const EARTH_CHAIN_ID = "earth-2";

export const EARTH_RPC_URL = isDev
  ? "/rpc"
  : (import.meta.env.VITE_EARTH_RPC ?? "https://rpc.erth.network");

export const EARTH_API_URL = isDev
  ? "/api"
  : (import.meta.env.VITE_EARTH_API ?? "https://api.erth.network");

export const ADDRESS_PREFIX = "earth";
export const UERTH = "uerth";
export const UANML = "uanml";

export const lpDenom = (poolId) => `dexlp/${poolId}`;

// External product & ecosystem links
export const DOCS_URL = import.meta.env.VITE_DOCS_URL ?? "https://docs.erth.network";
export const GITHUB_URL = import.meta.env.VITE_GITHUB_URL ?? "https://github.com/zenopie/earth-network-chain";
export const RELEASES_URL = `${GITHUB_URL}/releases/latest`;
export const PLAY_STORE_URL =
  import.meta.env.VITE_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=network.erth.wallet";
export const APP_STORE_URL = import.meta.env.VITE_APP_STORE_URL ?? "";
export const MOBILE_RELEASES_URL =
  import.meta.env.VITE_MOBILE_RELEASES_URL ??
  "https://github.com/zenopie/earth-network-mobile/releases";
export const MOBILE_APP_URL = import.meta.env.VITE_MOBILE_APP_URL ?? "/#get-app";
