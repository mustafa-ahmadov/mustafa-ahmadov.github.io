#!/usr/bin/env bash
# SOFAZ Yeni İl Gecəsi: start the app in the background, shared on the network.
# Usage: ./start.sh                 (shared on the network; auto-detects this computer's address)
#        ./start.sh --host 10.0.0.5 (shared, using a specific address)
#        ./start.sh --local         (only this computer: http://localhost:8000)
# Stop it with ./stop.sh
cd "$(dirname "$0")"
[ -d /opt/homebrew/opt/node@22/bin ] && export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
PORT="${PORT:-8000}"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install Node.js 20 or newer (https://nodejs.org) and try again."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "First start: installing packages (needs internet, takes a minute)..."
  npm install --omit=dev --no-audit --no-fund || { echo "npm install failed."; exit 1; }
fi
if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$PORT/"; then
  echo "The app is already running (port $PORT is in use). Run ./stop.sh first to restart it."
  exit 1
fi

MODE=--lan
if [ "$1" = "--local" ]; then
  MODE=""
  shift
fi
nohup node serve.js $MODE --port "$PORT" "$@" > server.log 2>&1 &
echo $! > server.pid
# On a Mac, keep the computer awake while the app runs.
if command -v caffeinate >/dev/null 2>&1; then
  nohup caffeinate -i -w "$(cat server.pid)" >/dev/null 2>&1 &
fi

echo "Starting..."
for i in $(seq 1 60); do
  grep -q "Prod" server.log 2>/dev/null && break
  kill -0 "$(cat server.pid)" 2>/dev/null || break
  sleep 1
done

LINK=$(grep -o "http://[0-9a-z.]*:$PORT" server.log | tail -1)
if [ -n "$LINK" ]; then
  if [ -z "$MODE" ]; then
    echo "Yeni İl Gecəsi is running on this computer only. Open: $LINK"
  else
    echo "Yeni İl Gecəsi is running. Share this link: $LINK"
  fi
  echo "(You can close the terminal now. To stop: ./stop.sh   Log: server.log)"
else
  echo "Something went wrong. Last lines of server.log:"
  tail -20 server.log
  exit 1
fi
