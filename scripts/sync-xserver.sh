#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export ONNXRUNTIME_NODE_INSTALL_CUDA="${ONNXRUNTIME_NODE_INSTALL_CUDA:-skip}"

if [[ ! -d node_modules ]]; then
  npm ci
fi

npm run build

GATE_SW="$ROOT/xserver/sw.js"
GATE_HTACCESS="$ROOT/xserver/.htaccess"
for f in auth.php gate.php index.php; do
  if [[ ! -f "$ROOT/xserver/$f" ]]; then
    echo "missing xserver/$f" >&2
    exit 1
  fi
done

rsync -a --delete \
  --exclude 'auth.php' \
  --exclude 'gate.php' \
  --exclude 'index.php' \
  --exclude '.htaccess' \
  --exclude 'sw.js' \
  dist/ "$ROOT/xserver/"

if ! cmp -s "$GATE_SW" "$ROOT/xserver/sw.js" 2>/dev/null; then
  cp "$GATE_SW" "$ROOT/xserver/sw.js"
fi
if ! cmp -s "$GATE_HTACCESS" "$ROOT/xserver/.htaccess" 2>/dev/null; then
  cp "$GATE_HTACCESS" "$ROOT/xserver/.htaccess"
fi

echo "xserver/ is ready ($(wc -c < "$ROOT/xserver/assets/index-iHPJWJS6.js" 2>/dev/null || echo 0) bytes main js)"