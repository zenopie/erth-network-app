#!/usr/bin/env bash
#
# Runs the site's read-only checks: scripts/checks/<name>.mjs, each bundled by
# vite and run under node. Any FAIL exits 1.
set -euo pipefail
APP="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP"
STUBBED=(amounts dex handles shielded governance personhood staking explorer)

run() {
  local name="$1" out
  [ -f "scripts/checks/$name.mjs" ] || { echo "no scripts/checks/$name.mjs" >&2; return 2; }
  if ! out="$(CHECK="$name" npx vite build --config scripts/vite.check.config.js 2>&1)"; then
    echo "$out" >&2
    return 1
  fi
  echo '{"type":"module"}' > "build-check/$name/package.json"
  node "build-check/$name/$name.js"
}

trap 'rm -rf "$APP/build-check"' EXIT
case "${1:?usage: check.sh <name>|all}" in
  all)
    failed=()
    for name in "${STUBBED[@]}"; do
      echo "== $name"
      run "$name" || failed+=("$name")
    done
    if [ ${#failed[@]} -gt 0 ]; then echo "failed: ${failed[*]}" >&2; exit 1; fi
    echo "all passed: ${STUBBED[*]}"
    ;;
  *) run "$1" ;;
esac
