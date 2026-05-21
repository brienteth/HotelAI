#!/bin/bash

# OtelAI Production Deployment Runbook

## 🎯 Pre-Deployment Checklist

- [ ] All environment variables configured in `.env.production`
- [ ] Docker images built and tested locally
- [ ] VPS/Server SSH access verified
- [ ] Domain DNS configured
- [ ] SSL certificate obtained (Let's Encrypt)
- [ ] Backup of previous version created
- [ ] Team notified of deployment window

---

## 📋 Quick Deployment Steps

### Option A: Automated Setup (Recommended)

```bash
# 1. On your local machine, prepare the deployment
git clone <your-repo> && cd OtelAI
npm run build
docker build -t otelai:v1.0 .

# 2. SSH to your VPS
ssh ubuntu@yourdomain.com

# 3. Run setup script
curl -fsSL https://your-server/setup-production.sh | bash -s - yourdomain.com

# 4. Edit environment
nano /opt/otelai/.env.production
# Add real credentials: OPACUS_API_KEY, TELEGRAM_BOT_TOKEN, etc.

# 5. Start services
cd /opt/otelai
docker-compose --env-file .env.production up -d
```

### Option B: Manual Setup

```bash
# 1. On VPS, create directory
mkdir -p /opt/otelai && cd /opt/otelai

# 2. Clone code (or scp it)
git clone https://github.com/yourorg/OtelAI.git .

# 3. Configure environment
cp .env.production.example .env.production
nano .env.production  # Edit with real keys

# 4. Create secrets directory
mkdir -p secrets
chmod 700 secrets

# 5. Build and start
npm run build
docker-compose --env-file .env.production build
docker-compose --env-file .env.production up -d
```

---

## 🔐 Environment Setup Details

### Get Required Credentials

1. **Opacus API Key**
   - Register at: https://api.opacus.network
   - Store securely in `.env.production`

2. **Telegram Bot Token**
   - Chat with @BotFather on Telegram
   - Create bot and get token
   - Set webhook: 
   ```bash
   curl -X POST "https://api.telegram.org/botYOUR_TOKEN/setWebhook" \
     -d "url=https://yourdomain.com/api/telegram/webhook"
   ```

3. **Hermes MCP (Agent Kernel)**
   - Run agent-kernel locally: `node hermes-server.js`
   - Or use remote Hermes endpoint
   - Get API key from Hermes config

4. **0G Storage Credentials** (Optional)
   - Get from 0G gateway provider
   - Falls back to OPACUS_API_KEY if not set

---

## 🚀 Deployment with Docker Compose

```bash
# Build images
docker-compose --env-file .env.production build

# Start services
docker-compose --env-file .env.production up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f otelai

# Stop services
docker-compose down

# Restart after config change
docker-compose --env-file .env.production up -d --force-recreate
```

---

## 📊 PM2 Production Setup (Alternative)

```bash
# If using PM2 instead of Docker Compose:

npm run build

# Set production environment
export NODE_ENV=production

# Load environment variables
source .env.production

# Start with PM2
pm2 start ecosystem.config.js --env production
pm2 save

# Reload (zero-downtime)
pm2 reload otelai

# Monitor
pm2 web  # Open http://localhost:9615

# View logs
pm2 logs otelai
```

---

## 🌐 Nginx SSL Setup

### Auto-Renewal with Certbot

```bash
# Get initial certificate
sudo certbot certonly --standalone -d yourdomain.com

# Setup auto-renewal
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Test renewal (dry run)
sudo certbot renew --dry-run

# View certificate info
sudo certbot certificates
```

### Verify Nginx Configuration

```bash
# Test config
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx

# Check SSL
openssl s_client -connect yourdomain.com:443

# Test SSL grade
curl -I https://yourdomain.com
```

---

## ✅ Post-Deployment Verification

```bash
# 1. Health check
curl https://yourdomain.com/health

# 2. Check Telegram webhook
curl "https://api.telegram.org/botYOUR_TOKEN/getWebhookInfo" | jq .

# 3. Test API
curl -X POST https://yourdomain.com/api/hotels/search \
  -H "Content-Type: application/json" \
  -d '{"lat":36.8841,"lng":30.7056}'

# 4. Check logs
docker-compose logs --tail 50 otelai

# 5. Monitor performance
docker stats otelai

# 6. Verify SSL
echo | openssl s_client -servername yourdomain.com -connect yourdomain.com:443 2>/dev/null | grep "subject="
```

---

## 🔄 Continuous Integration Setup

### GitHub Actions Deployment

```yaml
name: Deploy to Production

on:
  push:
    branches: [main, production]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Build
        run: npm ci && npm run build
      
      - name: Build Docker
        run: docker build -t otelai:${{ github.sha }} .
      
      - name: Deploy via SSH
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ubuntu
          key: ${{ secrets.DEPLOY_KEY }}
          script: |
            cd /opt/otelai
            git pull origin main
            docker-compose --env-file .env.production pull
            docker-compose --env-file .env.production up -d --force-recreate
            docker-compose exec -T otelai npm run build
            sleep 5
            curl https://yourdomain.com/health
```

### GitHub Secrets Required

- `DEPLOY_HOST`: VPS IP or hostname
- `DEPLOY_KEY`: SSH private key for deployment user
- `OPACUS_API_KEY`: Production Opacus key
- `TELEGRAM_BOT_TOKEN`: Production bot token

---

## 🔄 Rollback Procedure

```bash
# If deployment fails, quickly rollback:

# 1. Stop current version
docker-compose down

# 2. Revert to previous image
git checkout previous_commit
npm run build

# 3. Restart
docker-compose --env-file .env.production up -d

# 4. Verify
curl https://yourdomain.com/health
```

---

## 📊 Monitoring & Logging

### Docker Logs

```bash
# Real-time logs
docker-compose logs -f otelai

# Last 100 lines
docker-compose logs --tail 100 otelai

# View specific time range
docker-compose logs --since 2h otelai

# Export logs
docker-compose logs otelai > backup_logs_$(date +%Y%m%d).log
```

### System Monitoring

```bash
# CPU and memory
docker stats otelai

# Resource usage over time
docker stats --no-stream

# Container inspect
docker inspect otelai-server

# View environment
docker inspect otelai-server | grep -A 20 Env
```

### Health Monitoring

```bash
# Simple health check (every 60s)
while true; do
  curl -sS https://yourdomain.com/health | jq .ok
  sleep 60
done

# Advanced monitoring (recommended)
# Setup Prometheus, Grafana, or New Relic
```

---

## 🛡️ Security Hardening

### After Deployment

```bash
# 1. Secure SSH
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# 2. Update firewall rules
sudo iptables -A INPUT -p tcp --dport 4000 -j DROP  # Block direct access to app
sudo iptables -A INPUT -i docker0 -j ACCEPT          # Allow Docker internal

# 3. Secure Docker
sudo usermod -aG docker ubuntu  # Only trusted users
sudo chmod 600 /opt/otelai/.env.production

# 4. Secrets permission
chmod 700 /opt/otelai/secrets
chmod 600 /opt/otelai/secrets/*

# 5. Backup secrets (encrypted)
tar -czf secrets_backup_$(date +%Y%m%d).tar.gz /opt/otelai/secrets
openssl enc -aes-256-cbc -salt -in secrets_backup_*.tar.gz -out secrets_backup_*.tar.gz.enc
```

---

## 🆘 Troubleshooting

### Container Won't Start

```bash
# Check logs
docker-compose logs otelai

# Verify environment
docker-compose config

# Test image locally
docker run --rm -it otelai:v1.0 npm run build

# Check Docker daemon
docker ps
systemctl status docker
```

### High CPU/Memory Usage

```bash
# Monitor resources
docker stats --no-stream

# Check logs for errors
docker-compose logs otelai | grep -i error

# Reduce instances (if using PM2)
pm2 stop otelai
pm2 delete otelai
pm2 start ecosystem.config.js --env production --instances 1
```

### Telegram Webhook Not Receiving

```bash
# Verify webhook registered
curl "https://api.telegram.org/botYOUR_TOKEN/getWebhookInfo"

# Test webhook manually
curl -X POST https://yourdomain.com/api/telegram/webhook \
  -H "Content-Type: application/json" \
  -d '{"update_id":1,"message":{"chat":{"id":12345},"text":"/status"}}'

# Check Nginx logs
tail -f /var/log/nginx/otelai_access.log
```

### SSL Certificate Issues

```bash
# Verify certificate
sudo openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -text -noout

# Test SSL
curl -vI https://yourdomain.com

# Renew manually
sudo certbot renew --force-renewal

# Check certificate expiry
echo | openssl s_client -servername yourdomain.com -connect yourdomain.com:443 2>/dev/null | grep "notAfter"
```

---

## 📈 Scaling

### Horizontal Scaling

```bash
# Run on multiple servers with load balancer
# Update docker-compose to use external Postgres/Redis
# Configure Nginx upstream with multiple servers

upstream otelai_cluster {
  server server1.internal:4000;
  server server2.internal:4000;
  server server3.internal:4000;
}
```

### Vertical Scaling

```bash
# Increase instances
pm2 stop otelai
pm2 delete otelai
INSTANCES=6 pm2 start ecosystem.config.js

# Increase memory
pm2 start ecosystem.config.js --max-memory-restart 2G
```

---

## ✅ Success Checklist

After deployment, verify:

- [ ] Health endpoint returns `{"ok":true}`
- [ ] Telegram webhook registered
- [ ] HTTPS certificate valid
- [ ] Logs are rotating properly
- [ ] Nginx forwarding requests correctly
- [ ] All environment variables loaded
- [ ] Opacus API responding
- [ ] Database/0G storage connected
- [ ] Monitoring/alerting active
- [ ] Backup system running

---

## 📞 Support & Escalation

If issues arise:

1. Check logs: `docker-compose logs -f otelai`
2. Verify environment: `docker-compose config`
3. Test endpoints manually
4. Revert to previous version if critical
5. Contact: admin@yourdomain.com

---

**Last Updated**: 2026-05-19
**Version**: 1.0.0
