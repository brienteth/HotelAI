# OtelAI — Autonomous Hospitality Operating System

AI-native autonomous hotel operating system powered by Opacus, 0G storage/compute, H3 geospatial indexing, and Telegram-native guest/staff workflows.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Guest/Staff Telegram Bots                 │
│                   (Mini App + WebApp UI)                    │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                      OtelAI Express Server                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ Telegram API │  │ H3 Indexing  │  │ Opacus Telemetry │  │
│  │              │  │ & Discovery  │  │ & Identity       │  │
│  └──────────────┘  └──────────────┘  └──────────────────┘  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ IoT Mgmt     │  │ Staff Bot    │  │ 0G Storage/      │  │
│  │              │  │ + Task Queue │  │ Compute Client   │  │
│  └──────────────┘  └──────────────┘  └──────────────────┘  │
└───────────────────────────┬─────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
┌───────▼──────┐  ┌─────────▼────────┐  ┌──────▼────────┐
│ Opacus       │  │ 0G Storage       │  │ Agent Kernel  │
│ (DID/Proof)  │  │ (Guest Memory)   │  │ (Hermes MCP)  │
└──────────────┘  └──────────────────┘  └───────────────┘
```

## 🎯 Key Features

### Guest Side
- **Telegram Bot** — AI concierge, reservations, multilingual support
- **Telegram Mini App** — Modern UI, digital room key, QR/NFC scanning
- **Pre-Arrival Flow** — Zero reception waiting; auto check-in
- **Room Controls** — IoT device management via Telegram
- **Loyalty System** — AI-driven personalized rewards

### Staff Side
- **Task Queue** — Housekeeping, maintenance, security tasks
- **H3 Routing** — Optimized staff routing and dispatch
- **SLA Tracking** — Real-time deadline monitoring
- **Proof Upload** — Image/document verification
- **Reputation System** — Performance-based staffing

### Infrastructure
- **Opacus Integration** — DID-based identity, telemetry, proofs
- **0G Storage** — Guest memories, OCR documents, receipts
- **0G Compute** — Dynamic pricing, occupancy forecasting
- **H3 Indexing** — Geospatial hotel discovery, worker routing
- **IoT Management** — Smart locks, lights, AC, sensors

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Docker (optional)
- Telegram Bot Token (from @BotFather)

### Installation

```bash
# Clone and install
git clone <repo>
cd OtelAI
npm install

# Build
npm run build

# Configure environment
cp .env.example .env
# Edit .env with your keys
```

### Development

```bash
npm run dev
```

Server runs on `http://localhost:4000`

### Testing

```bash
# Test Telegram webhook
npm run test:telegram

# Check health endpoint
curl http://localhost:4000/health
```

## 📡 API Endpoints

### Health & Status
```
GET /health
Response: { ok: true, service: "otelai", time: "..." }
```

### Hotel Discovery
```
POST /api/hotels/search
Body: {
  query?: "spa",
  lat: 36.8841,
  lng: 30.7056,
  radiusKm?: 5
}
Response: { ok: true, results: [...] }
```

### Hotel Reservation
```
POST /api/hotels/reserve
Body: {
  guestId: "guest-123",
  hotelId: "hotel-001",
  checkInDate: "2026-05-20",
  nights: 3
}
Response: { ok: true, reservation: {...} }
```

### Telegram Webhook
```
POST /api/telegram/webhook
Body: Telegram Update object
Commands:
  /status    - Check bot status
  /discover  - Search nearby hotels
  /reserve   - Start reservation
```

### Hermes MCP Telegram Send
```
POST /api/hermes/telegram/send
Body: { chatId: "12345", text: "Hello" }
Response: { ok: true, messageId: "msg_..." }
```

### 0G Upload/Compute
```
POST /api/0g/upload
Body: { key: "guest:123:memory", payload: {...} }

POST /api/0g/compute
Body: { task: "pricing_optimization", params: {...} }
```

## 🔧 Configuration

### Environment Variables (`.env`)

```env
# Server
PORT=4000

# Opacus
OPACUS_API_URL=https://api.opacus.network
OPACUS_API_KEY=your_key_here

# 0G Storage/Compute
OG_API_URL=https://0g-gateway.local
OG_API_KEY=your_key_here  # Falls back to OPACUS_API_KEY

# Telegram
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...

# Hermes MCP (agent-kernel)
HERMES_URL=http://localhost:3001
HERMES_API_KEY=your_key_here
```

## 🐳 Docker Deployment

### Build
```bash
docker build -t otelai:latest .
```

### Run
```bash
docker run -p 4000:4000 \
  -e TELEGRAM_BOT_TOKEN=xxx \
  -e OPACUS_API_KEY=yyy \
  otelai:latest
```

### Docker Compose
```bash
docker-compose up -d
```

## ⚙️ Production Deployment (PM2)

```bash
# Install PM2 globally
npm install -g pm2

# Build & start
npm run build
pm2 start ecosystem.config.js

# Check status
pm2 status

# View logs
pm2 logs otelai

# Stop/Restart
pm2 restart otelai
pm2 stop otelai
```

## 🔄 CI/CD

GitHub Actions workflow (`.github/workflows/ci-cd.yml`):
- Runs tests on push/PR
- Builds Docker image
- Deploys to production (configure secrets)

To enable:
1. Add `DEPLOY_HOST` and `DEPLOY_KEY` secrets in GitHub
2. Configure deployment script

## 📂 Project Structure

```
OtelAI/
├── src/
│   ├── index.ts               # Express server
│   ├── hotels.ts              # Hotel catalog & search
│   ├── h3-indexer.ts          # H3 spatial indexing
│   ├── h3-optimizer.ts        # H3 discovery optimization
│   ├── telegram.ts            # Guest Telegram bot
│   ├── staff-bot.ts           # Worker task management
│   ├── iot-manager.ts         # Smart device control
│   ├── opacus-client.ts       # Opacus integration
│   ├── hermes-mcp-client.ts   # Secure token management
│   └── zeroG.ts               # 0G storage/compute
├── public/
│   └── mini-app.html          # Telegram Mini App UI
├── scripts/
│   └── testTelegram.js        # Webhook test script
├── Dockerfile                 # Container config
├── docker-compose.yml         # Multi-container setup
├── ecosystem.config.js        # PM2 config
├── .github/workflows/
│   └── ci-cd.yml              # GitHub Actions
└── package.json
```

## 🔐 Security

- **Token Management**: Bot tokens stored securely via Hermes MCP
- **DID-Based Identity**: Opacus passports for all entities
- **Encrypted Telemetry**: 0G storage with encryption
- **Role-Based Access**: Staff permissions per task type
- **Audit Logs**: All actions tracked via Opacus

## 📊 Monitoring

- `/health` endpoint for uptime checks
- PM2 dashboard: `pm2 web` (port 9615)
- Opacus telemetry dashboard
- Docker container logs: `docker logs otelai`

## 🔮 Next Steps

1. **Opacus DID Integration** — Full identity system
2. **zk-Passport Layer** — Privacy-first OCR verification
3. **Event Bus** — NATS/Kafka for async events
4. **AI Multi-Agent System** — Specialized concierge agents
5. **Dynamic Pricing AI** — Occupancy/event-based rates
6. **Cross-Hotel Network** — Distributed hotel federation

## 📝 License

MIT

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch
3. Submit a PR with tests

## 📞 Support

- GitHub Issues for bug reports
- Documentation: see `/docs` folder
- Telegram: @OtelAI (official channel)

