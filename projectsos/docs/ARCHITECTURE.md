# BusSOS System Architecture

## Dual-Mode Full-Stack Topology

BusSOS supports **Vercel Serverless Deployment** out of the box while preserving an optional **Standalone Express + Socket.IO Gateway** (`apps/server`) for persistent WebSocket environments:

1. **Client Layer (`apps/web`)**:
   - Next.js 15 App Router + React 19 + Tailwind CSS + Framer Motion.
   - Service Worker (`/sw.js`) caches the offline app shell and `/offline` route.
   - IndexedDB (`bussos_offline_db`) stores offline incidents with `localId` and `idempotencyKey`.
   - Sync Engine handles exponential backoff (`2s..32s`) and automatic reconnection flush.
2. **API & Real-Time Layer**:
   - **Vercel Mode**: Next.js Route Handlers (`/api/*`) + Prisma Client + SSE (`/api/events`) + 8s smart polling fallback.
   - **Socket Mode**: `apps/server` (Express + Socket.IO) when `NEXT_PUBLIC_SOCKET_URL` is configured.
3. **Database Layer (`prisma/schema.prisma`)**:
   - PostgreSQL with strict unique constraints on `Incident.idempotencyKey`, `User.email`, `Bus.busNumber`, and `Route.routeNumber`.
   - Multi-tenant ready via `Organization` foreign keys.
