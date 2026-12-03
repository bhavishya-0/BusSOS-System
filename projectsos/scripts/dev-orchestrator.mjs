import { spawn } from "node:child_process";
import path from "node:path";
import {
  DEFAULT_PG_HOST,
  DEFAULT_PG_PORT,
  ensureWorkspaceGenerated,
  findFreeTcpPort,
  formatPGliteDatabaseUrl,
  killProcessTree,
  loadEnvWithDefaults,
  parseDatabaseUrl,
  probePostgresAuth,
  readActivePgState,
  rewriteDatabaseUrl,
  runCommand,
  waitForTcpPort,
} from "./pg-runtime.mjs";

const cwd = process.cwd();

function startLocalPgProcess(baseEnv, preferredPort, host) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/local-pg.mjs"], {
      cwd,
      stdio: ["inherit", "inherit", "inherit", "ipc"],
      env: {
        ...baseEnv,
        PGPORT: String(preferredPort),
        PGHOST: host,
      },
    });

    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      killProcessTree(child);
      reject(new Error("Timed out waiting for embedded local PostgreSQL startup"));
    }, 20000);

    const cleanupListeners = () => {
      clearTimeout(timeout);
      child.off("message", onMessage);
      child.off("exit", onExit);
      child.off("error", onError);
    };

    const onMessage = async (msg) => {
      if (!msg || msg.type !== "ready" || settled) return;
      try {
        await waitForTcpPort(msg.port, msg.host || DEFAULT_PG_HOST, 10000, child);
        settled = true;
        cleanupListeners();
        resolve({ child, ...msg });
      } catch (err) {
        if (settled) return;
        settled = true;
        cleanupListeners();
        killProcessTree(child);
        reject(err);
      }
    };

    const onExit = (code, signal) => {
      if (settled) return;
      settled = true;
      cleanupListeners();
      reject(new Error(`local-pg.mjs exited unexpectedly (code=${code ?? "null"}, signal=${signal ?? "none"})`));
    };

    const onError = (err) => {
      if (settled) return;
      settled = true;
      cleanupListeners();
      reject(err);
    };

    child.on("message", onMessage);
    child.on("exit", onExit);
    child.on("error", onError);
  });
}

async function main() {
  const { env } = loadEnvWithDefaults(cwd, process.env);
  const childEnv = { ...env };
  const parsedDb = parseDatabaseUrl(childEnv.DATABASE_URL);
  const dataDir = path.resolve(cwd, childEnv.BUSSOS_PG_DATADIR || ".bussos-pgdata");
  const forceLocalPg = childEnv.BUSSOS_FORCE_LOCAL_PG === "1" || childEnv.BUSSOS_FORCE_LOCAL_PG === "true";
  const useExternalDb = childEnv.BUSSOS_USE_EXTERNAL_DB === "1" || childEnv.BUSSOS_USE_EXTERNAL_DB === "true";

  await ensureWorkspaceGenerated(cwd, childEnv);

  let pgProc = null;

  if (useExternalDb || (parsedDb && !parsedDb.isLoopback)) {
    console.log(
      `[BusSOS Dev] Using configured external PostgreSQL (${parsedDb?.hostname || "custom"}:${parsedDb?.port || DEFAULT_PG_PORT})`
    );
  } else {
    const activeState = await readActivePgState(cwd);
    if (activeState && path.resolve(activeState.dataDir || "") === dataDir) {
      const activeHost = activeState.host || DEFAULT_PG_HOST;
      childEnv.DATABASE_URL = formatPGliteDatabaseUrl(childEnv.DATABASE_URL, activeState.port, activeHost);
      childEnv.DIRECT_URL = rewriteDatabaseUrl(childEnv.DIRECT_URL || childEnv.DATABASE_URL, activeState.port, activeHost);
      childEnv.PGPORT = String(activeState.port);
      console.log(`[BusSOS Dev] Reusing active local PostgreSQL on ${activeState.host}:${activeState.port}`);
    } else {
      const configuredPort = parsedDb?.port || DEFAULT_PG_PORT;
      const configuredHost = parsedDb?.hostname || DEFAULT_PG_HOST;
      let externalReady = false;

      if (!forceLocalPg) {
        const probe = await probePostgresAuth(childEnv.DATABASE_URL, 1500);
        if (probe.ok) {
          externalReady = true;
          console.log(
            `[BusSOS Dev] Connected to existing PostgreSQL on ${configuredHost}:${configuredPort} (${probe.method})`
          );
        } else if (probe.reason !== "connection_refused") {
          console.warn(
            `[BusSOS Dev] Port ${configuredHost}:${configuredPort} is occupied by an incompatible service (${probe.reason}${probe.code ? `: ${probe.code}` : ""}); starting embedded PGlite on an available port.`
          );
        }
      }

      if (!externalReady) {
        const started = await startLocalPgProcess(childEnv, configuredPort, DEFAULT_PG_HOST);
        pgProc = started.child;
        const boundHost = started.host || DEFAULT_PG_HOST;
        childEnv.DATABASE_URL = formatPGliteDatabaseUrl(childEnv.DATABASE_URL, started.port, boundHost);
        childEnv.DIRECT_URL = rewriteDatabaseUrl(childEnv.DIRECT_URL || childEnv.DATABASE_URL, started.port, boundHost);
        childEnv.PGPORT = String(started.port);
      }
    }
  }

  let webProc = null;
  let cleaningUp = false;

  const cleanup = (exitCode = 0) => {
    if (cleaningUp) return;
    cleaningUp = true;
    killProcessTree(webProc);
    killProcessTree(pgProc);
    process.exit(exitCode);
  };

  process.on("SIGINT", () => cleanup(0));
  process.on("SIGTERM", () => cleanup(0));

  if (pgProc) {
    pgProc.on("exit", (code) => {
      if (!cleaningUp) {
        console.error(`[BusSOS Dev] Local PostgreSQL exited unexpectedly (code=${code ?? "null"}). Stopping dev server.`);
        cleanup(typeof code === "number" && code !== 0 ? code : 1);
      }
    });
  }

  try {
    await runCommand("npx prisma db push --schema=prisma/schema.prisma --skip-generate", {
      cwd,
      env: childEnv,
    });
    await runCommand("npx tsx prisma/seed.ts", {
      cwd,
      env: childEnv,
    });

    const preferredWebPort = Number(childEnv.PORT || 3000);
    const webPort = await findFreeTcpPort(preferredWebPort, DEFAULT_PG_HOST, [3001, 3002, 3003, 3004, 3005, 0]);
    if (webPort !== preferredWebPort) {
      console.warn(`[BusSOS Dev] Web port ${preferredWebPort} is busy; starting Next.js on http://localhost:${webPort}`);
    }

    if (childEnv.NEXT_PUBLIC_APP_URL === "http://localhost:3000" && webPort !== 3000) {
      childEnv.NEXT_PUBLIC_APP_URL = `http://localhost:${webPort}`;
    }
    if (childEnv.CORS_ORIGIN === "http://localhost:3000" && webPort !== 3000) {
      childEnv.CORS_ORIGIN = `http://localhost:${webPort}`;
    }

    webProc = spawn(`npx next dev -p ${webPort}`, {
      cwd: path.resolve(cwd, "apps/web"),
      stdio: "inherit",
      shell: true,
      env: {
        ...childEnv,
        PORT: String(webPort),
      },
    });

    webProc.on("exit", (code) => {
      if (!cleaningUp) {
        cleanup(typeof code === "number" ? code : 0);
      }
    });
  } catch (err) {
    killProcessTree(webProc);
    killProcessTree(pgProc);
    throw err;
  }
}

main().catch((err) => {
  console.error("[BusSOS Dev] Startup failed:", err);
  process.exit(1);
});
