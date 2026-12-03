import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  clearActivePgState,
  DEFAULT_PG_HOST,
  ensureWorkspaceGenerated,
  findFreeTcpPort,
  formatPGliteDatabaseUrl,
  killProcessTree,
  loadEnvWithDefaults,
  readActivePgState,
  rewriteDatabaseUrl,
  runCommand,
  startPGliteServerWithFallback,
  writeActivePgState,
} from "./pg-runtime.mjs";

const cwd = process.cwd();

async function waitForServer(url, webProc, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (webProc && (webProc.exitCode !== null || webProc.signalCode !== null)) {
      throw new Error(`Next.js server exited prematurely (code=${webProc.exitCode}, signal=${webProc.signalCode})`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const { env } = loadEnvWithDefaults(cwd, process.env);
  const childEnv = { ...env };
  const dataDir = path.resolve(cwd, childEnv.BUSSOS_PG_DATADIR || ".bussos-pgdata");

  await ensureWorkspaceGenerated(cwd, childEnv);

  const nextBuildId = path.resolve(cwd, "apps/web/.next/BUILD_ID");
  if (!fs.existsSync(nextBuildId)) {
    console.log("[Verify] Building Next.js app (apps/web/.next missing)...");
    await runCommand("npm --workspace=apps/web run build", { cwd, env: childEnv });
  }

  let startedPg = null;
  let wroteState = false;
  let webProc = null;

  try {
    const activeState = await readActivePgState(cwd);
    if (activeState && path.resolve(activeState.dataDir || "") === dataDir) {
      const activeHost = activeState.host || DEFAULT_PG_HOST;
      childEnv.DATABASE_URL = formatPGliteDatabaseUrl(childEnv.DATABASE_URL, activeState.port, activeHost);
      childEnv.DIRECT_URL = rewriteDatabaseUrl(childEnv.DIRECT_URL || childEnv.DATABASE_URL, activeState.port, activeHost);
      childEnv.PGPORT = String(activeState.port);
      console.log(`[Verify] Reusing running local PostgreSQL on ${activeState.host}:${activeState.port}`);
    } else {
      startedPg = await startPGliteServerWithFallback({
        dataDir,
        preferredPort: Number(childEnv.PGPORT || 5432),
        host: DEFAULT_PG_HOST,
        maxConnections: 25,
        baseDatabaseUrl: childEnv.DATABASE_URL,
      });
      childEnv.DATABASE_URL = startedPg.databaseUrl;
      childEnv.DIRECT_URL = rewriteDatabaseUrl(childEnv.DIRECT_URL || startedPg.directUrl, startedPg.port, startedPg.host);
      childEnv.PGPORT = String(startedPg.port);

      writeActivePgState(cwd, {
        pid: process.pid,
        host: startedPg.host,
        port: startedPg.port,
        databaseUrl: startedPg.databaseUrl,
        dataDir,
        startedAt: new Date().toISOString(),
      });
      wroteState = true;
      console.log(`[Verify] Embedded PostgreSQL started on ${startedPg.host}:${startedPg.port}`);
    }

    await runCommand("npx prisma db push --schema=prisma/schema.prisma --skip-generate", {
      cwd,
      env: childEnv,
    });
    await runCommand("npx tsx prisma/seed.ts", {
      cwd,
      env: childEnv,
    });

    const webPort = await findFreeTcpPort(3099, DEFAULT_PG_HOST, [3099, 3100, 3101, 3102, 0]);
    const baseUrl = `http://127.0.0.1:${webPort}`;

    webProc = spawn(`npx next start -p ${webPort}`, {
      cwd: path.resolve(cwd, "apps/web"),
      stdio: "pipe",
      shell: true,
      env: {
        ...childEnv,
        PORT: String(webPort),
        NEXT_PUBLIC_APP_URL: baseUrl,
      },
    });

    await waitForServer(`${baseUrl}/api/health`, webProc);
    console.log(`[Verify] Next.js production server ready on :${webPort}`);

    // 1. Health & OpenAPI & Landing
    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    if (health.database !== "connected") throw new Error("Health check DB not connected");

    const homeRes = await fetch(`${baseUrl}/`);
    if (homeRes.status !== 200) throw new Error(`Landing page failed (${homeRes.status})`);

    const docsRes = await fetch(`${baseUrl}/api/docs`);
    if (docsRes.status !== 200) throw new Error(`OpenAPI docs failed (${docsRes.status})`);

    // 2. Passenger Demo Login
    const paxLogin = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "PASSENGER" }),
    });
    if (paxLogin.status !== 200) throw new Error(`Passenger demo login failed (${paxLogin.status})`);
    const paxCookie = paxLogin.headers.get("set-cookie")?.split(";")[0];
    if (!paxCookie) throw new Error("Missing session cookie");

    // 3. Create Offline-Synced SOS + Idempotency Duplicate Check
    const idemKey = `verify-idem-${Date.now()}`;
    const create1 = await fetch(`${baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: paxCookie },
      body: JSON.stringify({
        idempotencyKey: idemKey,
        category: "MEDICAL",
        description: "E2E offline sync verification",
        isSos: true,
        capturedOffline: true,
        latitude: null,
        longitude: null,
      }),
    });
    if (create1.status !== 201) throw new Error(`Expected 201 create, got ${create1.status}`);
    const inc1 = await create1.json();

    const create2 = await fetch(`${baseUrl}/api/incidents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: paxCookie },
      body: JSON.stringify({
        idempotencyKey: idemKey,
        category: "MEDICAL",
        description: "E2E offline sync verification duplicate",
        isSos: true,
        capturedOffline: true,
      }),
    });
    const inc2 = await create2.json();
    if (create2.status !== 200 || !inc2.duplicate || inc2.incident.id !== inc1.incident.id) {
      throw new Error("Idempotency duplicate check failed");
    }

    // 4. RBAC Enforcement: Passenger cannot acknowledge
    const forbiddenAck = await fetch(`${baseUrl}/api/incidents/${inc1.incident.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: paxCookie },
      body: JSON.stringify({ action: "ACKNOWLEDGE" }),
    });
    if (forbiddenAck.status !== 403) {
      throw new Error(`Expected 403 RBAC denial for passenger, got ${forbiddenAck.status}`);
    }

    // 5. Operator Login & Lifecycle (ACKNOWLEDGE -> RESOLVE)
    const opLogin = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "OPERATOR" }),
    });
    if (opLogin.status !== 200) throw new Error(`Operator demo login failed (${opLogin.status})`);
    const opCookie = opLogin.headers.get("set-cookie")?.split(";")[0];
    if (!opCookie) throw new Error("Missing operator cookie");

    const ackRes = await fetch(`${baseUrl}/api/incidents/${inc1.incident.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: opCookie },
      body: JSON.stringify({ action: "ACKNOWLEDGE", note: "E2E verified" }),
    });
    if (ackRes.status !== 200) throw new Error(`Operator acknowledge failed (${ackRes.status})`);

    const resolveRes = await fetch(`${baseUrl}/api/incidents/${inc1.incident.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: opCookie },
      body: JSON.stringify({ action: "RESOLVE", note: "Scene safe" }),
    });
    if (resolveRes.status !== 200) throw new Error(`Operator resolve failed (${resolveRes.status})`);
    const resolved = await resolveRes.json();
    if (resolved.incident.status !== "RESOLVED") throw new Error("Resolve transition failed");

    // 6. Analytics endpoint
    const analyticsRes = await fetch(`${baseUrl}/api/analytics?days=30`, {
      headers: { Cookie: opCookie },
    });
    if (analyticsRes.status !== 200) throw new Error(`Analytics request failed (${analyticsRes.status})`);
    const analytics = await analyticsRes.json();
    if (!analytics.summary || analytics.summary.totalIncidents < 7) {
      throw new Error("Analytics summary check failed");
    }

    console.log("[Verify] ALL E2E FULL-STACK CHECKS PASSED:", {
      incidentCode: inc1.incident.code,
      duplicatePrevented: inc2.duplicate,
      rbacBlockedPassenger: forbiddenAck.status,
      finalStatus: resolved.incident.status,
      totalSeededAndLiveIncidents: analytics.summary.totalIncidents,
    });
  } finally {
    killProcessTree(webProc);
    if (wroteState) {
      clearActivePgState(cwd, process.pid);
    }
    if (startedPg) {
      await startedPg.server.stop().catch(() => undefined);
      await startedPg.db.close().catch(() => undefined);
    }
  }
}

main().catch((err) => {
  console.error("[Verify] FAILED:", err);
  process.exit(1);
});
