import path from "node:path";
import {
  clearActivePgState,
  DEFAULT_PG_HOST,
  DEFAULT_PG_PORT,
  loadEnvWithDefaults,
  parseDatabaseUrl,
  readActivePgState,
  startPGliteServerWithFallback,
  writeActivePgState,
} from "./pg-runtime.mjs";

const cwd = process.cwd();
const { env } = loadEnvWithDefaults(cwd, process.env);
const parsedDb = parseDatabaseUrl(env.DATABASE_URL);
const preferredPort = Number(process.env.PGPORT || parsedDb?.port || DEFAULT_PG_PORT);
const host = process.env.PGHOST || (parsedDb?.isLoopback ? parsedDb.hostname : DEFAULT_PG_HOST) || DEFAULT_PG_HOST;
const strictPort = process.env.PGPORT_STRICT === "1" || process.env.PGPORT_STRICT === "true";
const dataDir = path.resolve(cwd, process.env.BUSSOS_PG_DATADIR || ".bussos-pgdata");

async function main() {
  const existing = await readActivePgState(cwd);
  if (existing && path.resolve(existing.dataDir || "") === dataDir) {
    console.log(
      `[BusSOS Local PG] Already running on ${existing.host}:${existing.port} (PID ${existing.pid}, data: ${dataDir})`
    );
    process.send?.({
      type: "ready",
      reused: true,
      host: existing.host,
      port: existing.port,
      databaseUrl: existing.databaseUrl,
    });
    return;
  }

  const started = await startPGliteServerWithFallback({
    dataDir,
    preferredPort,
    host,
    maxConnections: 25,
    strictPort,
    baseDatabaseUrl: env.DATABASE_URL,
  });

  writeActivePgState(cwd, {
    pid: process.pid,
    host: started.host,
    port: started.port,
    databaseUrl: started.databaseUrl,
    directUrl: started.directUrl,
    dataDir,
    startedAt: new Date().toISOString(),
  });

  console.log(
    `[BusSOS Local PG] PGlite PostgreSQL listening on ${started.host}:${started.port} (data: ${dataDir})`
  );
  if (started.fallbackUsed) {
    console.log(`[BusSOS Local PG] Active DATABASE_URL="${started.databaseUrl}"`);
  }

  process.send?.({
    type: "ready",
    reused: false,
    host: started.host,
    port: started.port,
    databaseUrl: started.databaseUrl,
    directUrl: started.directUrl,
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearActivePgState(cwd, process.pid);
    await started.server.stop().catch(() => undefined);
    await started.db.close().catch(() => undefined);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  process.on("exit", () => {
    clearActivePgState(cwd, process.pid);
  });
}

main().catch((err) => {
  clearActivePgState(cwd, process.pid);
  console.error("[BusSOS Local PG] Failed to start:", err);
  process.exit(1);
});
