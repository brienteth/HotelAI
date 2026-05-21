#!/bin/bash
# OtelAI - Complete System Test Suite
# Tests all guest & staff workflows

echo "🚀 ========================================"
echo "   OtelAI AI-Native Hospitality OS"
echo "   Full System Test Suite"
echo "=========================================="
echo ""

BASE_URL="http://localhost:4000"
GUEST_ID="test_guest_001"
HOTEL_ID="hotel-001"
STAFF_ID="staff_001"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test 1: Guest Discovery
echo -e "${BLUE}[TEST 1] Guest Hotel Discovery${NC}"
curl -s -X POST "$BASE_URL/api/hotels/search" \
  -H "Content-Type: application/json" \
  -d '{"query":"spa","lat":41.0,"lng":28.0,"radiusKm":5}' | jq '.results[0:2] | .[] | {name, address}'
echo ""

# Test 2: Guest Booking
echo -e "${BLUE}[TEST 2] Guest Reservation${NC}"
RESERVATION=$(curl -s -X POST "$BASE_URL/api/hotels/reserve" \
  -H "Content-Type: application/json" \
  -d "{
    \"guestId\":\"$GUEST_ID\",
    \"hotelId\":\"hotel-001\",
    \"checkInDate\":\"2026-05-19T14:00:00Z\",
    \"nights\":3
  }")
echo $RESERVATION | jq '.reservation | {reservationId, roomNumber, totalPrice}'
echo ""

# Test 3: Concierge Service Requests
echo -e "${BLUE}[TEST 3] Concierge - Spa Request${NC}"
curl -s -X POST "$BASE_URL/api/concierge/request" \
  -H "Content-Type: application/json" \
  -d "{
    \"guestId\":\"$GUEST_ID\",
    \"hotelId\":\"$HOTEL_ID\",
    \"type\":\"spa\",
    \"content\":\"Lüks masaj paketi istiyorum\",
    \"budget\":200
  }" | jq '{recommendations: .recommendations[0:2], suggestedPrice: .suggestedPrice}'
echo ""

echo -e "${BLUE}[TEST 4] Concierge - Dining Request${NC}"
curl -s -X POST "$BASE_URL/api/concierge/request" \
  -H "Content-Type: application/json" \
  -d "{
    \"guestId\":\"$GUEST_ID\",
    \"hotelId\":\"$HOTEL_ID\",
    \"type\":\"dining\",
    \"content\":\"Deniz manzarasında romantik yemek istiyorum\"
  }" | jq '{recommendations: .recommendations[0:2]}'
echo ""

# Test 5: IoT Room Controls
echo -e "${BLUE}[TEST 5] IoT - Room Controls${NC}"
echo "  5a. Lights dimming..."
curl -s -X POST "$BASE_URL/api/iot/control" \
  -H "Content-Type: application/json" \
  -d "{
    \"roomId\":\"245\",
    \"device\":\"lights\",
    \"action\":\"dim\",
    \"value\":30
  }" | jq '.message'

echo "  5b. AC temperature..."
curl -s -X POST "$BASE_URL/api/iot/control" \
  -H "Content-Type: application/json" \
  -d "{
    \"roomId\":\"245\",
    \"device\":\"ac\",
    \"action\":\"setTemp\",
    \"value\":20
  }" | jq '.message'

echo "  5c. Room status..."
curl -s "$BASE_URL/api/iot/status/245" | jq '{devices: {lights: .devices.lights, ac: .devices.ac, airQuality: .devices.airQuality}}'
echo ""

# Test 6: Task Management (Housekeeping)
echo -e "${BLUE}[TEST 6] Task Management - Create Cleaning Task${NC}"
TASK=$(curl -s -X POST "$BASE_URL/api/tasks/create" \
  -H "Content-Type: application/json" \
  -d "{
    \"hotelId\":\"$HOTEL_ID\",
    \"roomId\":\"245\",
    \"type\":\"cleaning\",
    \"title\":\"Oda temizliği\",
    \"priority\":\"high\",
    \"slaMinutes\":30
  }")
echo $TASK | jq '{taskId: .taskId, ok: .ok, error: .error}'
echo ""

# Test 7: Telegram Guest Bot
echo -e "${BLUE}[TEST 7] Telegram Guest Bot - /status Command${NC}"
curl -s -X POST "$BASE_URL/api/telegram/webhook" \
  -H "Content-Type: application/json" \
  -d '{
    "update_id":5001,
    "message":{
      "message_id":500,
      "date":1234567890,
      "chat":{"id":999,"type":"private"},
      "from":{"id":999,"is_bot":false,"first_name":"TestGuest"},
      "text":"/status"
    }
  }' | jq '.result.text'
echo ""

# Test 8: Telegram Guest Bot - /start with Mini App
echo -e "${BLUE}[TEST 8] Telegram - /start with Mini App Button${NC}"
curl -s -X POST "$BASE_URL/api/telegram/webhook" \
  -H "Content-Type: application/json" \
  -d '{
    "update_id":5002,
    "message":{
      "message_id":501,
      "chat":{"id":999,"type":"private"},
      "from":{"id":999,"is_bot":false,"first_name":"TestGuest"},
      "text":"/start"
    }
  }' | jq '.result.result.reply_markup.inline_keyboard[0][0] | {text, url: .web_app.url}'
echo ""

# Test 9: Staff Bot
echo -e "${BLUE}[TEST 9] Staff Telegram Bot - /tasks${NC}"
curl -s -X POST "$BASE_URL/api/staff/webhook" \
  -H "Content-Type: application/json" \
  -d "{
    \"update_id\":6001,
    \"message\":{
      \"message_id\":600,
      \"chat\":{\"id\":\"$STAFF_ID\",\"type\":\"private\"},
      \"from\":{\"id\":\"$STAFF_ID\",\"is_bot\":false,\"first_name\":\"Ahmet\"},
      \"text\":\"/tasks\"
    }
  }" | jq '.result.text'
echo ""

echo -e "${GREEN}✅ All tests completed!${NC}"
echo ""
echo "📱 Next: Open Telegram and send /start to @tradegmn_bot"
echo "🌐 Mini App URL: https://b891-78-186-104-243.ngrok-free.app/mini-app.html"
echo ""
