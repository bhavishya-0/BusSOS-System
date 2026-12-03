# BusSOS Deployment Guide (Vercel + PostgreSQL)

## Option A: Deploy Full-Stack on Vercel (Recommended)

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository into Vercel (keep Root Directory as `.` so `vercel.json` builds `@bussos/shared` + Prisma + `apps/web`).
3. Attach a managed PostgreSQL database (Vercel Postgres, Neon, or Supabase) and set:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `JWT_SECRET` (minimum 32 random chars)
   - `NEXT_PUBLIC_DEMO_MODE="true"`
4. Deploy! After the first deploy, initialize schema and demo data:
   ```bash
   DATABASE_URL="<your-prod-url>" npx prisma db push --schema=prisma/schema.prisma
   DATABASE_URL="<your-prod-url>" npm run db:seed
   ```

## Option B: Docker Compose (Web + Socket.IO Server + PostgreSQL)

```bash
docker compose -f docker/docker-compose.yml up --build
```
