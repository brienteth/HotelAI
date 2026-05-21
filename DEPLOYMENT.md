# OtelAI Deployment Guide

Production deployment'ta OtelAI'yi Docker veya PM2 ile çalıştırabilirsiniz. Her iki yöntem için konfigürasyon adımları aşağıda anlatılmıştır.

## 🚀 Hızlı Başlangıç

### Option 1: Docker (Önerilen)

```bash
# 1. Image'ı build et
npm run build
docker build -t otelai:latest .

# 2. Environment file oluştur
cat > .env.production << EOF
PORT=4000
OPACUS_API_URL=https://api.opacus.network
OPACUS_API_KEY=your_production_key_here
TELEGRAM_BOT_TOKEN=your_bot_token_here
HERMES_URL=http://localhost:3001
HERMES_API_KEY=your_hermes_key_here
OG_API_URL=https://0g-gateway.yourhost.com
OG_API_KEY=your_0g_key_here
EOF

# 3. Docker Compose ile başlat
docker-compose up -d
```

### Option 2: PM2 (VPS / Kendi Server)

```bash
# 1. Build et
npm run build

# 2. Environment file oluştur
cp .env.example .env.production
# Edit .env.production with real credentials

# 3. PM2 ile başlat
NODE_ENV=production pm2 start ecosystem.config.js --env production

# 4. PM2'yi boot başlangıcında başlatacak şekilde konfigüre et
pm2 startup
pm2 save
```

---

## 📋 Environment Variables (Kritik)

| Variable | Required | Example | Notes |
|----------|----------|---------|-------|
| `PORT` | No | 4000 | Default 4000 |
| `OPACUS_API_URL` | Yes | https://api.opacus.network | Opacus endpoint |
| `OPACUS_API_KEY` | Yes | opk_xxx | DID, telemetry, 0G fallback |
| `TELEGRAM_BOT_TOKEN` | Yes | 123456:ABC-xxx | From @BotFather |
| `HERMES_URL` | Yes | http://localhost:3001 | agent-kernel Hermes MCP |
| `HERMES_API_KEY` | Yes | hk_xxx | Hermes authentication |
| `OG_API_URL` | No | https://0g-gateway.local | 0G Storage endpoint |
| `OG_API_KEY` | No | og_xxx | Falls back to OPACUS_API_KEY |

---

## 🐳 Docker Deployment Details

### docker-compose.yml Configuration

```yaml
version: '3.9'
services:
  otelai:
    image: otelai:latest
    ports:
      - "4000:4000"
    environment:
      - PORT=4000
      - OPACUS_API_URL=${OPACUS_API_URL}
      - OPACUS_API_KEY=${OPACUS_API_KEY}
      - TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN}
      - HERMES_URL=${HERMES_URL}
      - HERMES_API_KEY=${HERMES_API_KEY}
      - OG_API_URL=${OG_API_URL:-}
      - OG_API_KEY=${OG_API_KEY:-}
    volumes:
      - ./logs:/app/logs
      - ./secrets:/app/secrets
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s
    restart: unless-stopped
    
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro
    depends_on:
      - otelai
    restart: unless-stopped
```

### Docker Healthcheck

Server otomatik olarak 30 saniyede bir `/health` endpoint'ini kontrol eder:
```
GET /health
Response: { ok: true, service: "otelai", time: "..." }
```

Unhealthy container'lar otomatik olarak restart edilir (retries: 3).

---

## ⚙️ PM2 Production Config

### ecosystem.config.js

```javascript
module.exports = {
  apps: [
    {
      name: 'otelai',
      script: 'dist/index.js',
      instances: 'max',           // CPU cores kadar process
      exec_mode: 'cluster',       // Cluster mode load balancing
      env: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      error_file: 'logs/err.log',
      out_file: 'logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      max_memory_restart: '500M',  // Memory leak protection
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
    },
  ],
};
```

### PM2 Commands

```bash
# Status check
pm2 status

# Logs
pm2 logs otelai
pm2 logs otelai --lines 100

# Restart
pm2 restart otelai

# Stop
pm2 stop otelai

# Reload (zero-downtime)
pm2 reload otelai

# Dashboard
pm2 web  # Opens http://localhost:9615

# Save state for reboot
pm2 save
```

---

## 🔐 Security Checklist

### Telegram Token Storage
- Tokens encrypted via Hermes MCP (`/api/hermes/telegram/register`)
- Stored in `secrets/hermes_tokens.json` (AES-256-GCM)
- Never expose raw tokens in logs or environment variables

### Secrets Management
```bash
# Create secrets directory
mkdir -p secrets/
chmod 700 secrets/

# Add to .gitignore
echo "secrets/" >> .gitignore
echo ".env*" >> .gitignore
```

### HTTPS / SSL Setup

#### Self-Signed Certificate (Testing)
```bash
openssl req -x509 -newkey rsa:4096 -keyout certs/key.pem -out certs/cert.pem -days 365 -nodes
```

#### Let's Encrypt (Production)
```bash
# Using Certbot
certbot certonly --standalone -d yourdomain.com
# Copy to certs/
cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem certs/cert.pem
cp /etc/letsencrypt/live/yourdomain.com/privkey.pem certs/key.pem
```

---

## 🌐 Reverse Proxy (nginx)

### nginx.conf

```nginx
upstream otelai {
  server otelai:4000;
}

server {
  listen 80;
  server_name yourdomain.com;
  return 301 https://$server_name$request_uri;
}

server {
  listen 443 ssl http2;
  server_name yourdomain.com;

  ssl_certificate /etc/nginx/certs/cert.pem;
  ssl_certificate_key /etc/nginx/certs/key.pem;

  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;

  location / {
    proxy_pass http://otelai;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
  }

  location /api/telegram/webhook {
    proxy_pass http://otelai;
    proxy_set_header Host $host;
    proxy_set_header Content-Type application/json;
  }
}
```

---

## 📊 Monitoring & Logs

### PM2 Monitoring
```bash
pm2 web              # Web dashboard (port 9615)
pm2 monit            # Terminal monitoring
pm2 logs --json      # JSON logs
```

### Log Files
```
logs/
├── err.log           # Error output
├── out.log           # Standard output
└── otelai.log        # Server logs
```

### Health Check Command
```bash
# Every 30 seconds
curl -f http://localhost:4000/health
```

---

## 🔄 Deployment CI/CD

### GitHub Actions Workflow

```yaml
name: Deploy OtelAI

on:
  push:
    branches: [main, production]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Build
        run: npm ci && npm run build
      
      - name: Build Docker image
        run: docker build -t otelai:${{ github.sha }} .
      
      - name: Push to registry
        run: docker push otelai:${{ github.sha }}
      
      - name: Deploy to server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ubuntu
          key: ${{ secrets.DEPLOY_KEY }}
          script: |
            docker pull otelai:${{ github.sha }}
            docker-compose up -d
```

### Secrets to Configure in GitHub

- `DEPLOY_HOST`: Production server IP/domain
- `DEPLOY_KEY`: SSH private key for deployment
- `DOCKER_REGISTRY_TOKEN`: Docker Hub authentication

---

## 🛠️ Scaling

### Horizontal Scaling (Multiple Servers)

```bash
# Load balancer (nginx)
upstream otelai_servers {
  server server1.internal:4000;
  server server2.internal:4000;
  server server3.internal:4000;
}

# Health check
health_uri /health;
```

### Vertical Scaling (Single Server)

```bash
# Increase memory limit
pm2 start ecosystem.config.js --max-memory-restart 1G

# Increase log rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

---

## 🚨 Troubleshooting

### Container Won't Start

```bash
# Check logs
docker logs otelai

# Check environment
docker inspect otelai | grep -A 20 Env

# Rebuild without cache
docker build --no-cache -t otelai:latest .
```

### PM2 Process Crashed

```bash
# Check status
pm2 status

# View error log
tail -f logs/err.log

# Restart
pm2 restart otelai

# Full restart (risky)
pm2 kill && npm run build && pm2 start ecosystem.config.js
```

### Telegram Webhook Not Receiving

```bash
# Verify webhook URL set
curl -sS "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getWebhookInfo"

# Check if endpoint is reachable
curl -sS -X POST "https://yourdomain.com/api/telegram/webhook" \
  -H "Content-Type: application/json" \
  -d '{"update_id":1}'

# View incoming requests
tail -f logs/out.log | grep "webhook\|telegram"
```

### Memory Leak Detection

```bash
# Monitor memory usage
pm2 monit

# Check if process is growing
watch -n 1 'ps aux | grep node'

# Force restart on memory threshold
pm2 restart otelai --max-memory-restart 500M
```

---

## 🔄 Zero-Downtime Updates

### Using PM2 Reload

```bash
npm run build
pm2 reload otelai  # Reloads cluster one process at a time
```

### Using Docker

```bash
# Build new image
docker build -t otelai:latest .

# Pull new image
docker pull otelai:latest

# Graceful shutdown and restart
docker-compose up -d
```

---

## 📝 Backup & Recovery

### Backup Critical Files

```bash
# Hermes tokens
tar -czf backups/hermes_tokens_$(date +%Y%m%d).tar.gz secrets/

# Database
tar -czf backups/db_$(date +%Y%m%d).tar.gz /path/to/database/

# Configuration
tar -czf backups/config_$(date +%Y%m%d).tar.gz .env* docker-compose.yml
```

### Automated Backup (Cron)

```bash
# Every day at 2 AM
0 2 * * * cd /opt/otelai && tar -czf backups/backup_$(date +\%Y\%m\%d).tar.gz secrets/ .env* && find backups/ -mtime +30 -delete
```

---

## ✅ Pre-Production Checklist

- [ ] Environment variables configured and tested
- [ ] HTTPS certificate installed and valid
- [ ] Telegram bot token registered and webhook verified
- [ ] Opacus API key tested
- [ ] 0G storage connectivity verified
- [ ] Hermes MCP server running and accessible
- [ ] Database backups automated
- [ ] Monitoring and alerting configured
- [ ] Load testing completed
- [ ] Security scanning passed
- [ ] Rate limiting configured
- [ ] CORS policies set
- [ ] Error tracking (Sentry, etc.) configured
- [ ] Logs retention policy set
- [ ] Disaster recovery plan documented

---

## 📞 Support

For deployment issues:
1. Check logs: `docker logs otelai` or `pm2 logs otelai`
2. Verify environment variables
3. Test API endpoints manually
4. Check GitHub Actions workflow
5. Review Telegram webhook status

Emergency revert:
```bash
docker-compose down
git checkout previous_version
npm run build
docker build -t otelai:latest .
docker-compose up -d
```
