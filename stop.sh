#!/usr/bin/env bash
# SOFAZ Yeni İl Gecəsi: stop the app started with ./start.sh
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
PIDS=""
[ -f server.pid ] && kill -0 "$(cat server.pid)" 2>/dev/null && PIDS="$(cat server.pid)"
if command -v lsof >/dev/null 2>&1; then
  PIDS="$PIDS $(lsof -t -iTCP:$PORT -iTCP:$((PORT + 80)) -sTCP:LISTEN 2>/dev/null)"
elif command -v fuser >/dev/null 2>&1; then
  PIDS="$PIDS $(fuser $PORT/tcp $((PORT + 80))/tcp 2>/dev/null)"
fi
PIDS=$(echo $PIDS | tr ' ' '\n' | sort -u | tr '\n' ' ')
rm -f server.pid
if [ -z "${PIDS// /}" ]; then
  echo "The app is not running."
  exit 0
fi
kill $PIDS 2>/dev/null
pkill -f "caffeinate -i ./serve.js" 2>/dev/null
echo "Yeni İl Gecəsi stopped."
