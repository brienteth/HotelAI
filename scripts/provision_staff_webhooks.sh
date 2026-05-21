#!/usr/bin/env bash
# Provision staff bot webhooks for entries in data/hotels-staff.json
# Usage: NGROK_URL=https://... ./scripts/provision_staff_webhooks.sh
set -euo pipefail
ROOT_DIR=$(cd "$(dirname "$0")/.." && pwd)
MAPPING_FILE="$ROOT_DIR/data/hotels-staff.json"
NGROK_URL=${NGROK_URL:-$(curl -s http://127.0.0.1:4000/api/config | jq -r '.ngrokUrl' 2>/dev/null || echo "")}
if [ -z "$NGROK_URL" ] ; then
  echo "ERROR: NGROK_URL not provided and /api/config did not return a value. Set NGROK_URL env or start ngrok." >&2
  exit 1
fi
if [ ! -f "$MAPPING_FILE" ]; then
  echo "No mapping file found at $MAPPING_FILE" >&2
  exit 1
fi
jq -r 'to_entries[] | "\(.key) \(.value.staffBotToken)"' "$MAPPING_FILE" | while read -r HOTEL TOKEN; do
  echo "Provisioning webhook for hotel=$HOTEL token=${TOKEN:0:8}..."
  # Set webhook for each staff bot token to point to /api/staff/webhook
  curl -s -X POST "https://api.telegram.org/bot${TOKEN}/setWebhook" -d "url=${NGROK_URL}/api/staff/webhook" | jq . || echo "Failed to set webhook for ${HOTEL}"
done

echo "Done provisioning." 
