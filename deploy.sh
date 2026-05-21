#!/bin/bash
# OtelAI Production Deployment Script
# Usage: ./deploy.sh <environment> <version>

set -e

ENVIRONMENT=${1:-production}
VERSION=${2:-latest}
SERVICE_NAME="otelai"
WORK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 OtelAI Deployment Start (env: $ENVIRONMENT, version: $VERSION)"

# Load environment
if [ ! -f "$WORK_DIR/.env.$ENVIRONMENT" ]; then
  echo "❌ .env.$ENVIRONMENT not found"
  exit 1
fi

source "$WORK_DIR/.env.$ENVIRONMENT"

# 1. Build
echo "📦 Building..."
npm run build

# 2. Docker
echo "🐳 Building Docker image..."
docker build -t "$SERVICE_NAME:$VERSION" .
docker tag "$SERVICE_NAME:$VERSION" "$SERVICE_NAME:latest"

# 3. Docker Compose
echo "🔧 Starting services via Docker Compose..."
docker-compose --env-file ".env.$ENVIRONMENT" up -d

# 4. Health Check
echo "✅ Health check..."
sleep 5
HEALTH=$(curl -sS http://localhost:4000/health || echo '{"ok":false}')
if echo "$HEALTH" | grep -q '"ok":true'; then
  echo "✅ Server is healthy"
else
  echo "⚠️  Server health check failed"
  docker-compose logs otelai | tail -20
fi

# 5. PM2 (if not using Docker Compose)
if [ "$USE_PM2" == "true" ]; then
  echo "📊 Starting with PM2..."
  NODE_ENV=$ENVIRONMENT pm2 start ecosystem.config.js --env $ENVIRONMENT
  pm2 save
fi

echo "✅ Deployment complete!"
echo "📊 Monitor: pm2 logs $SERVICE_NAME"
echo "🔗 API: http://localhost:4000/health"
