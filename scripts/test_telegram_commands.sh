#!/usr/bin/env bash
set -euo pipefail
BASE=${BASE:-http://localhost:4000}
GUEST_CHAT=999000
NAME="TestAgent"
LANG=tr

echo "Starting Telegram commands integration test against $BASE"

# helper
post() {
  local payload=$1
  echo
  echo "===> POST: $payload"
  curl -sS -X POST "$BASE/api/telegram/webhook" -H 'Content-Type: application/json' -d "$payload" | jq . || true
}

send_msg() {
  local text=$1
  post "{\"message\": {\"chat\": {\"id\": ${GUEST_CHAT}}, \"from\": {\"id\": ${GUEST_CHAT}, \"language_code\": \"${LANG}\", \"first_name\": \"${NAME}\"}, \"text\": \"${text}\"}}"
}

send_callback() {
  local data=$1
  curl -sS -X POST "$BASE/api/telegram/webhook" -H 'Content-Type: application/json' -d "{\"callback_query\": {\"id\": \"cb-$(date +%s)%$RANDOM\", \"from\": {\"id\": ${GUEST_CHAT}, \"language_code\": \"${LANG}\", \"first_name\": \"${NAME}\"}, \"data\": \"${data}\", \"message\": { \"chat\": { \"id\": ${GUEST_CHAT} } } }}" | jq . || true
}

# Sequence:
echo "1) /start"
send_msg "/start@OpacusHotelBot"

echo "2) Provide registration details (name, email)"
send_msg "${NAME} Test"
send_msg "test@example.com"

echo "3) Start reservation flow"
send_msg "/reserve"
send_msg "Antalya"
send_msg "2026-06-01"
send_msg "2026-06-02"
send_msg "2"
send_msg "deluxe"
send_msg "spa"
send_msg "onayla"

echo "4) /start to see menu and mini app"
send_msg "/start@OpacusHotelBot"

echo "5) /checkin -> trigger passport callback"
send_msg "/checkin"
send_callback "checkin:passport"

echo "6) /key -> should return a digital key"
send_msg "/key"

echo "7) Concierge: book spa"
send_msg "Spa rezervasyonu istiyorum"

echo "8) Room clean request"
send_msg "/room clean"

echo "Finished tests"

exit 0