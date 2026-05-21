#!/bin/bash
# OtelAI Production Server Setup Script
# Run this on your VPS/server to prepare environment

set -e

DOMAIN=${1:-yourdomain.com}
USER=${2:-ubuntu}

echo "🚀 Setting up OtelAI production server"
echo "Domain: $DOMAIN"
echo "User: $USER"

# 1. Update system
echo "📦 Updating system packages..."
sudo apt-get update
sudo apt-get upgrade -y

# 2. Install dependencies
echo "📦 Installing Docker, Docker Compose, Git..."
sudo apt-get install -y \
  apt-transport-https \
  ca-certificates \
  curl \
  gnupg \
  lsb-release \
  git \
  wget \
  build-essential

# 3. Install Docker
if ! command -v docker &> /dev/null; then
  echo "📦 Installing Docker..."
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
  echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | \
    sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
  sudo apt-get update
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
  sudo usermod -aG docker $USER
fi

# 4. Install Node.js (for PM2 if not using Docker)
if ! command -v node &> /dev/null; then
  echo "📦 Installing Node.js..."
  curl -sL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
  sudo npm install -g pm2
fi

# 5. Install Certbot for Let's Encrypt
echo "📦 Installing Certbot..."
sudo apt-get install -y certbot python3-certbot-nginx

# 6. Create application directory
echo "📁 Creating application directory..."
sudo mkdir -p /opt/otelai
sudo chown $USER:$USER /opt/otelai
cd /opt/otelai

# 7. Clone repository (example)
# git clone https://github.com/yourorg/OtelAI.git .

# 8. Create secrets directory
mkdir -p secrets
chmod 700 secrets

# 9. SSL Certificate (Let's Encrypt)
echo "🔐 Setting up SSL certificate..."
sudo certbot certonly --standalone -d $DOMAIN --non-interactive --agree-tos -m admin@$DOMAIN

# 10. Configure .env.production
echo "📝 Creating .env.production..."
cat > .env.production << EOF
PORT=4000
NODE_ENV=production

OPACUS_API_URL=https://api.opacus.network
OPACUS_API_KEY=YOUR_KEY_HERE

TELEGRAM_BOT_TOKEN=YOUR_BOT_TOKEN_HERE

HERMES_URL=http://localhost:3001
HERMES_API_KEY=YOUR_HERMES_KEY_HERE

OG_API_URL=
OG_API_KEY=

DEPLOY_TYPE=docker
USE_PM2=false
EOF

# 11. Configure Nginx
echo "🔧 Configuring Nginx..."
sudo sed -i "s/yourdomain.com/$DOMAIN/g" /opt/otelai/nginx.conf
sudo ln -sf /opt/otelai/nginx.conf /etc/nginx/sites-available/otelai
sudo ln -sf /etc/nginx/sites-available/otelai /etc/nginx/sites-enabled/otelai
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# 12. Setup logs directory
mkdir -p logs
chmod 755 logs

# 13. Docker Compose services
echo "🐳 Building Docker images..."
docker-compose --env-file .env.production build

# 14. Start services
echo "✅ Starting OtelAI..."
docker-compose --env-file .env.production up -d

# 15. Health check
echo "⏳ Waiting for service to be ready..."
sleep 5

if curl -sf http://localhost:4000/health > /dev/null; then
  echo "✅ OtelAI is running!"
else
  echo "⚠️  Service health check failed. Check logs:"
  docker-compose logs --tail 50 otelai
fi

# 16. Setup log rotation
echo "📊 Setting up log rotation..."
sudo tee /etc/logrotate.d/otelai > /dev/null << EOF
/opt/otelai/logs/*.log {
  daily
  missingok
  rotate 30
  compress
  delaycompress
  notifempty
  create 0640 $USER $USER
  sharedscripts
  postrotate
    docker-compose -f /opt/otelai/docker-compose.yml kill -s SIGUSR1 otelai > /dev/null 2>&1 || true
  endscript
}
EOF

echo "✅ Production setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Edit /opt/otelai/.env.production with real credentials"
echo "2. Set Telegram webhook: curl https://api.telegram.org/botYOUR_TOKEN/setWebhook -d url=https://$DOMAIN/api/telegram/webhook"
echo "3. Monitor: docker-compose -f /opt/otelai/docker-compose.yml logs -f otelai"
echo "4. Update DNS: Point $DOMAIN to this server's IP"
echo ""
echo "🔗 Access: https://$DOMAIN"
echo "📊 Monitoring: https://$DOMAIN/health"
