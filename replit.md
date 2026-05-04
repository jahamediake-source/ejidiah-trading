# Ejidiah AI Trading Platform

## Overview
A professional SMC/ICT-based algorithmic trading dashboard with live MT5 integration, AI signal management, trade journaling, portfolio analytics, and market regime detection.

## Architecture

### Monorepo Structure (pnpm workspaces)
```
artifacts/
  api-server/      — Express.js REST API (port 8080, path /api)
  trading-dashboard/ — React + Vite frontend (port 24210, path /)
  mockup-sandbox/  — Component preview server for canvas design work
lib/
  api-spec/        — OpenAPI 3.1 spec (source of truth for all endpoints)
  api-client-react/ — Generated React Query hooks (via Orval)
  api-zod/         — Generated Zod validation schemas (via Orval)
  db/              — Drizzle ORM schema + migrations (PostgreSQL)
```

### Key Libraries
- **Backend**: Express, Drizzle ORM, pino (logging)
- **Frontend**: React 18, Vite, Wouter (routing), TanStack Query, Recharts, shadcn/ui, Tailwind CSS
- **Codegen**: Orval generates hooks + schemas from `lib/api-spec/openapi.yaml`
- **Database**: PostgreSQL (Replit-managed), accessed via `DATABASE_URL`

### API Routes (base path `/api`)
| Method | Path | Description |
|--------|------|-------------|
| GET | /healthz | Health check |
| GET/POST | /trades | List / create trades |
| PATCH/DELETE | /trades/:id | Update / delete trade |
| GET/POST | /signals | List / create signals |
| PATCH | /signals/:id | Update signal status |
| GET | /portfolio/summary | Portfolio summary stats |
| GET/POST | /portfolio/snapshots | Balance history |
| GET | /dashboard/stats | Aggregated dashboard stats |
| GET/POST | /market/regime | Current regime / record regime |
| POST | /mt5/webhook | Receive MT5 EA events |
| GET | /mt5/activity | MT5 event log |
| GET | /mt5/status | MT5 connection status |

### Database Schema (Drizzle + PostgreSQL)
- **trades** — Trade journal with direction, strategy, entry/exit prices, P&L, MT5 ticket number
- **signals** — AI trading signals with confidence, risk:reward, regime
- **portfolio_snapshots** — Balance/equity history for equity curve
- **market_regimes** — SMC market regime detections (TRENDING/RANGING/VOLATILE/LOW_VOLATILITY)
- **mt5_events** — Raw MT5 EA webhook event log

### Frontend Pages
| Path | Page | Description |
|------|------|-------------|
| / | Dashboard | Overview stats, active signals, risk metrics |
| /trades | Trade Journal | Full trade history with close/filter UI |
| /signals | AI Signals | Signal feed with "Log Trade" conversion |
| /portfolio | Portfolio Analytics | Equity curve, strategy breakdown, monthly P&L |
| /market | Market Regime | Current regime, regime history, manual override |
| /mt5 | MT5 Bridge | Webhook setup, EA code snippet, live activity log |

## MT5 Integration
The platform accepts events from a MetaTrader 5 Expert Advisor via webhook:
- **POST /api/mt5/webhook** — EA sends JSON with `event` field
- **Auto-integration**: `signal` → creates signal record; `trade_open` → creates trade; `trade_close` → closes trade by MT5 ticket; `account_update` → creates portfolio snapshot
- EA configuration: Enable WebRequest in MT5 → add Replit domain → use provided MQL5 snippet

## Codegen Workflow
After editing `lib/api-spec/openapi.yaml`:
```bash
pnpm --filter @workspace/api-spec run codegen
```
This regenerates hooks in `lib/api-client-react` and Zod schemas in `lib/api-zod`.

**Important**: `lib/api-zod/src/index.ts` uses explicit `export type {}` (not `export * from`) for the types barrel to avoid naming conflicts with the Zod schema exports from `generated/api.ts`.

## Design
- Dark Bloomberg-style theme: near-black background (`#0a0a0a`), emerald green primary (`hsl(142 76% 36%)`)
- Monospace font throughout (terminal aesthetic)
- All uppercase section labels

## Seeded Data
- 30 days of portfolio snapshots
- 4 market regime detections
- 8 trades (6 closed, 2 open) across XAUUSD, EURUSD, GBPUSD, GBPJPY
- 5 AI signals (XAUUSD, GBPUSD, EURUSD, USDJPY)
