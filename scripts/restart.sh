#!/bin/bash
# Restart Claude Pet Runtime
# Usage: bash scripts/restart.sh
# This script handles missing DISPLAY by detecting the active X session

cd "$(dirname "$0")/.."

# Fix DISPLAY for headless/hook environments
if [ -z "$DISPLAY" ]; then
  # Try to detect the active X display from running processes
  DETECTED_DISPLAY=$(ps aux | grep -E 'electron|Xorg|X11' | grep -oP 'DISPLAY=:\d+' | head -1 | cut -d= -f2)
  if [ -z "$DETECTED_DISPLAY" ]; then
    # Fallback: check who owns the display
    DETECTED_DISPLAY=$(ls -1 /tmp/.X11-unix/ 2>/dev/null | sed 's/^X:*/:/' | head -1)
  fi
  if [ -z "$DETECTED_DISPLAY" ]; then
    # Last resort: try common values
    DETECTED_DISPLAY=":1"
  fi
  export DISPLAY="$DETECTED_DISPLAY"
  echo "Note: DISPLAY was not set, using $DISPLAY"
fi

echo "=== DISPLAY=$DISPLAY ==="

echo "=== Stopping existing pet ==="
pkill -9 -f "claude-pet-runtime.*electron" 2>/dev/null
sleep 1

# Also kill any leftover electron processes for this project
for pid in $(ps aux | grep "electron.*claude-pet-runtime" | grep -v grep | awk '{print $2}'); do
  kill -9 $pid 2>/dev/null
done
sleep 1

echo "=== Resetting to idle ==="
node src/hook.js --state idle 2>/dev/null

echo "=== Starting pet ==="
npm start 2>/dev/null &
sleep 8

# Verify it started (only works if xdotool is available and DISPLAY works)
if command -v xdotool &>/dev/null; then
  WID=$(xdotool search "" 2>/dev/null | while read w; do
    g=$(xdotool getwindowgeometry --shell $w 2>/dev/null)
    ww=$(echo "$g" | grep "^WIDTH=" | cut -d= -f2)
    wh=$(echo "$g" | grep "^HEIGHT=" | cut -d= -f2)
    if [ "$ww" = "180" ] && [ "$wh" = "200" ]; then
      echo $w
      break
    fi
  done)

  if [ -n "$WID" ]; then
    N=$(xdotool getwindowname $WID 2>/dev/null)
    G=$(xdotool getwindowgeometry $WID 2>/dev/null)
    echo "OK: Pet started (window $WID: $N)"
    echo "$G"
  else
    echo "WARNING: Pet window not found, check logs"
  fi
else
  # xdotool not available, check by process
  if ps aux | grep "claude-pet-runtime.*electron" | grep -v grep >/dev/null; then
    echo "OK: Pet process started (xdotool not available for window verification)"
  else
    echo "WARNING: Pet process not found"
  fi
fi
