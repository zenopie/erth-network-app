#!/usr/bin/env bash
# Configures optional Cloudflare Worker secrets for the non-custodial
# Injective -> Earth IBC bridge helper (`https://pay.erth.network`).
#
# Note: Non-secret config (`INJECTIVE_TO_EARTH_CHANNEL`, `EARTH_IBC_USDC_DENOM`)
# lives in `wrangler.jsonc` under `"vars"` so it does not collide with Wrangler secrets.
#
# Usage:
#   ./scripts/setup-cloudflare-onramp.sh
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" && -f "../earth-network-deploy/.env" ]]; then
  CF_TOKEN="$(grep '^CF_API_TOKEN=' ../earth-network-deploy/.env | cut -d= -f2- | tr -d '"' | tr -d "'")"
  if [[ -n "$CF_TOKEN" ]]; then
    export CLOUDFLARE_API_TOKEN="$CF_TOKEN"
  fi
fi

if ! npx wrangler whoami >/dev/null 2>&1; then
  echo "Wrangler is not authenticated. Run 'npx wrangler login' or set CLOUDFLARE_API_TOKEN first."
  exit 1
fi

echo "==> Configure Worker secrets for pay.erth.network (press Enter to skip optional fields):"

put_secret() {
  local name="$1"
  local prompt="$2"
  local value=""
  read -r -s -p "$prompt ($name): " value
  echo ""
  if [[ -n "$value" ]]; then
    printf "%s" "$value" | npx wrangler secret put "$name"
  else
    echo "  skipped $name"
  fi
}

put_secret "INJECTIVE_GAS_SPONSOR_PRIVATE_KEY" "[Optional] Injective INJ dust sponsor 32-byte hex key"
put_secret "EARTH_FEEGRANT_GRANTER_PRIVATE_KEY" "[Optional] Earth x/feegrant sponsor 32-byte hex key"

echo ""
echo "Done! Remember to set INJECTIVE_TO_EARTH_CHANNEL and EARTH_IBC_USDC_DENOM in wrangler.jsonc before deploying."
