#!/usr/bin/env bash
set -e

echo "==> Installing pnpm"
npm install -g pnpm@10.26.1

echo "==> Installing workspace dependencies"
pnpm install --frozen-lockfile

echo "==> Building frontend"
PORT=3000 BASE_PATH=/ NODE_ENV=production \
  pnpm --filter @workspace/trading-dashboard run build

echo "==> Building API server"
pnpm --filter @workspace/api-server run build

echo "==> Running database migrations"
pnpm --filter @workspace/db run push

echo "==> Build complete"
