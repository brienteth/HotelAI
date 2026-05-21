#!/usr/bin/env bash
set -euo pipefail
BASE=${BASE:-http://localhost:4000}

echo "Testing payments endpoints against $BASE"

curl -sS -X POST $BASE/api/payments/charge -H 'Content-Type: application/json' -d '{"amount":500,"currency":"TRY","guestId":"guest-test","metadata":{"bookingId":"BK-123"}}' | jq .

curl -sS -X POST $BASE/api/payments/verify -H 'Content-Type: application/json' -d '{"paymentId":"pay_stub_1","payload":{}}' | jq .
