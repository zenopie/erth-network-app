#!/bin/sh
# Regenerates scripts/fixtures/dex-swaps.json directly from earth-network-chain's
# x/dex/keeper/amm.go (committed code at ref, default HEAD). Nothing in the chain
# checkout is modified.
#
#   ./scripts/gen-dex-vectors.sh /path/to/earth-network-chain [ref]
set -eu
CHAIN=$(cd "${1:?usage: $0 /path/to/earth-network-chain [ref]}" && pwd)
REF=${2:-HEAD}
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="$HERE/fixtures/dex-swaps.json"
REV=$(git -C "$CHAIN" rev-parse --short "$REF")
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/chain"
git -C "$CHAIN" archive "$REF" | tar -x -C "$TMP/chain"
cp "$HERE/dexamm_test.go.in" "$TMP/chain/x/dex/keeper/zz_webapp_dex_vectors_test.go"
(cd "$TMP/chain" && DEX_VECTORS_OUT="$OUT" CHAIN_REV="$REV" GOFLAGS=-mod=mod go test ./x/dex/keeper -run '^TestWebAppDexSwapVectors$' -count=1 >/dev/null)
echo "wrote $OUT from chain $REV"
