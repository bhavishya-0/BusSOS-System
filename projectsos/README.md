# BusSOS — Connectivity-Resilient Public Transport Safety Platform

**Tagline:** *Every Journey Deserves a Safer Way Home.*

BusSOS is a full-stack public transportation emergency-response and safety monitoring platform built with a dark futuristic design system, offline-first PWA architecture (IndexedDB + exponential backoff + idempotent sync), role-based dashboards (Passenger, Driver, Control Room Operator, Admin), interactive fleet mapping, and real-time telemetry.

---

## Key Features

- **Cinematic 11-Section Landing Page:** Interactive hero transit radar, dead-zone problem storytelling, 7-stage response pipeline, 8-step interactive SOS demo, offline connectivity simulator, embedded Control Room preview, ecosystem network, analytics, and asymmetric feature explorer.
- **Offline-First PWA & Sync Engine:** Captures SOS and incident reports locally in IndexedDB (`Saved on Device` / `Waiting for Connection`), synchronizes automatically upon reconnection with exponential backoff (`2s -> 4s -> 8s -> 16s -> 32s`), and enforces backend idempotency (`idempotencyKey`) to prevent duplicates.
- **Passenger Companion (`/passenger`):** One-Tap SOS with 3-second accidental cancellation guard, optional GPS (works without GPS), anonymous reporting, image attachment validation (`<= 2MB` JPEG/PNG/WebP), incident history, and emergency contacts.
- **Driver Console (`/driver`):** Assigned bus & route telemetry, operational status switcher (`ACTIVE`, `ON_ROUTE`, `STOPPED`, `DELAYED`, `BREAKDOWN`, `EMERGENCY`), and cab priority alerts.
- **Control Room Command Center (`/control-room`):** Interactive dark Leaflet map (with Tactical Radar fallback), searchable/filterable/paginated incident table, CSV export, KPI cards, acknowledgement, unit assignment, critical escalation, internal notes, and live SSE/Socket.IO updates.
- **Admin & Analytics (`/admin`):** Real PostgreSQL safety analytics, route hotspots, Fleet Bus CRUD, Route & Stop CRUD, RBAC user role management, audit logs, and system configuration.
- **Connectivity Diagnostics Lab (`/diagnostics`):** Real `navigator.onLine` status, honest Network Information API reporting, IndexedDB queue metrics, and fault simulator (`OFFLINE`, `WEAK`, `API Failure`, `Timeout`, `Successful Retry`).

---

## Technology Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide React, React Hook Form + Zod, Recharts, Leaflet, `idb` (IndexedDB), Service Worker PWA.
- **Backend:** Next.js Route Handlers + SSE (`/api/events`) for zero-friction Vercel deployment, plus optional standalone Express.js + Socket.IO server (`apps/server`) for dedicated WebSocket hosting.
- **Database:** PostgreSQL + Prisma ORM (`prisma/schema.prisma`).
- **Testing:** Vitest unit, security, RBAC, and validation suites.

---

## Project Structure

```text
bussos/
├── apps/
│   ├── web/                # Full-stack Next.js 15 App (UI + REST API + SSE + PWA) -> Vercel target
│   └── server/             # Optional standalone Express + Socket.IO gateway
├── packages/
│   └── shared/             # Shared TypeScript enums, Zod schemas, RBAC matrix & state machine
├── prisma/
│   ├── schema.prisma       # PostgreSQL schema (18 models)
│   └── seed.ts             # Deterministic demo seed
├── scripts/
│   ├── local-pg.mjs        # Zero-setup embedded PostgreSQL (PGlite) for local dev
│   └── dev-orchestrator.mjs
├── docker/                 # Docker Compose & Dockerfiles
├── docs/                   # Architecture, ER diagram, Deployment docs
├── tests/                  # Vitest automated test suites
├── vercel.json             # Vercel monorepo deployment config
└── .env.example
```

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   Copy `.env.example` to `.env`.
3. **Start PostgreSQL (local embedded PostgreSQL included!):**
   In terminal 1:
   ```bash
   npm run dev:pg
   ```
   *(Or use any external PostgreSQL / Docker Compose in `docker/docker-compose.yml`.)*
4. **Push schema, generate Prisma client, and seed demo data:**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
5. **Run the application:**
   ```bash
   npm run dev:web
   ```
   Optionally run the standalone Socket.IO gateway:
   ```bash
   npm run dev:server
   ```

---

## Demo Accounts

Demo accounts are clearly labeled (`isDemo: true`) and accessible via one-click **Demo Access** buttons on `/login`:

- **Passenger:** `passenger@bussos.demo` (Maya Lin)
- **Driver:** `driver@bussos.demo` (Marcus Vance)
- **Control Room Operator:** `operator@bussos.demo` (Cmdr. Aris Thorne)
- **Administrator:** `admin@bussos.demo` (Sora Takahashi)

*(Password login also works for any account registered via `/login?tab=register` or seeded with `DEMO_USER_PASSWORD`.)*

---

## Testing & Verification

```bash
npm test
npm run typecheck
npm run lint
npm run build:vercel
```

---

## Deployment on Vercel

BusSOS is engineered for **single-click full-stack deployment on Vercel** via `vercel.json`:

1. Provision a PostgreSQL database (Vercel Postgres, Neon, or Supabase).
2. Set environment variables in Vercel Project Settings:
   - `DATABASE_URL` & `DIRECT_URL`
   - `JWT_SECRET` (cryptographically random 64-char secret)
   - `NEXT_PUBLIC_DEMO_MODE="true"` (or `"false"` in strict production)
3. Deploy from the repository root (`vercel.json` builds `@bussos/shared`, generates Prisma Client, and builds `apps/web`).
4. Run `npx prisma db push --schema=prisma/schema.prisma` and `npm run db:seed` against your production database.

*(Note: Real-time updates on Vercel automatically use Server-Sent Events `/api/events` + polling fallback; if you deploy `apps/server` separately on Railway/Render/Fly.io, set `NEXT_PUBLIC_SOCKET_URL` to upgrade clients to Socket.IO.)*

---

## Privacy, Safety & Limitations

- GPS permission is requested only when needed; incidents can always be submitted without GPS.
- Anonymous reports mask passenger identity from operational views.
- External SMS/Email dispatch is simulated when `SMTP_HOST` / `SMS_PROVIDER_API_KEY` are unconfigured and is explicitly labeled as simulated.
- Demo alerts do **not** contact public emergency dispatch services (911/112).
