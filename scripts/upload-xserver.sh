#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

bash "$ROOT/scripts/sync-xserver.sh"

KEY="${XSERVER_SSH_KEY:-/cursor/stores/bc-784d712e-6d0d-43c9-8f71-3eacd78337f4/internal/ninsougaku_xserver_rsa2048}"
HOST="${XSERVER_SSH_HOST:-sv10853.xserver.jp}"
PORT="${XSERVER_SSH_PORT:-10022}"
USER="${XSERVER_SSH_USER:-xs519923}"
REMOTE="${XSERVER_REMOTE_DIR:-/home/xs519923/xs519923.xsrv.jp/public_html/kaigimatomeru/}"

if [[ ! -f "$KEY" ]]; then
  echo "SSH key not found" >&2
  exit 1
fi
SSH_KEY="$KEY"
if [[ ! -r "$SSH_KEY" ]]; then
  echo "SSH key not readable" >&2
  exit 1
fi
TMP_KEY="$(mktemp)"
trap 'rm -f "$TMP_KEY"' EXIT
install -m 600 "$SSH_KEY" "$TMP_KEY"

RSYNC_SSH="ssh -p $PORT -i $TMP_KEY -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$ROOT/scripts/xserver-known_hosts"

rsync -avz --delete -e "$RSYNC_SSH" \
  "$ROOT/xserver/" "${USER}@${HOST}:${REMOTE}"

echo "uploaded to ${REMOTE}"