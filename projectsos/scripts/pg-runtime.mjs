import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

export const DEFAULT_PG_HOST = "127.0.0.1";
export const DEFAULT_PG_PORT = 5432;
export const DEFAULT_PG_CANDIDATES = [5432, 5433, 5434, 5435, 5436, 55432, 55433, 0];
export const PG_STATE_FILENAME = ".bussos-pg.json";
export const RETRYABLE_LISTEN_CODES = new Set(["EACCES", "EADDRINUSE", "EPERM"]);

export const DEFAULT_DEV_ENV = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public",
  DIRECT_URL: "postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public",
  JWT_SECRET: "local-dev-bussos-session-secret-key-992817263544-change-in-prod",
  AUTH_COOKIE_NAME: "bussos_session",
  CSRF_SECRET: "local-dev-csrf-secret-key-551199",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  NEXT_PUBLIC_SOCKET_URL: "",
  SERVER_PORT: "4000",
  CORS_ORIGIN: "http://localhost:3000",
  NEXT_PUBLIC_DEMO_MODE: "true",
  NEXT_PUBLIC_MAP_TILE_URL: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
  MAX_ATTACHMENT_BYTES: "2097152",
};

/**
 * Parse .env file contents without mutating existing environment keys.
 */
export function parseDotEnvContent(content) {
  const parsed = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim().replace(/^export\s+/, "");
    if (!key) continue;

    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIdx = value.indexOf(" #");
      if (commentIdx !== -1) {
        value = value.slice(0, commentIdx).trim();
      }
    }
    parsed[key] = value;
  }
  return parsed;
}

/**
 * Load .env into a cloned env object while tracking which keys came from the caller's shell.
 */
export function loadEnvWithDefaults(cwd = process.cwd(), baseEnv = process.env) {
  const explicitKeys = new Set(
    Object.keys(baseEnv).filter((k) => baseEnv[k] !== undefined && baseEnv[k] !== "")
  );
  const env = { ...baseEnv };
  const envPath = path.resolve(cwd, ".env");

  if (fs.existsSync(envPath)) {
    const fileVars = parseDotEnvContent(fs.readFileSync(envPath, "utf8"));
    for (const [key, value] of Object.entries(fileVars)) {
      if (env[key] === undefined || env[key] === "") {
        env[key] = value;
      }
    }
  }

  for (const [key, value] of Object.entries(DEFAULT_DEV_ENV)) {
    if (env[key] === undefined) {
      env[key] = value;
    }
  }

  return { env, explicitKeys, hasDotEnv: fs.existsSync(envPath) };
}

export function isLoopbackHost(hostname) {
  const normalized = (hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1";
}

export function parseDatabaseUrl(urlString) {
  if (!urlString) return null;
  try {
    const url = new URL(urlString);
    if (!url.protocol.startsWith("postgres")) return null;
    const port = url.port ? Number(url.port) : DEFAULT_PG_PORT;
    const database = url.pathname.replace(/^\//, "") || "postgres";
    return {
      raw: urlString,
      protocol: url.protocol,
      username: decodeURIComponent(url.username || "postgres"),
      password: decodeURIComponent(url.password || ""),
      hostname: url.hostname || DEFAULT_PG_HOST,
      port: Number.isFinite(port) && port > 0 ? port : DEFAULT_PG_PORT,
      database,
      isLoopback: isLoopbackHost(url.hostname),
    };
  } catch {
    return null;
  }
}

export function rewriteDatabaseUrl(baseUrl, port, host) {
  const fallback = `postgresql://postgres:postgres@${host || DEFAULT_PG_HOST}:${port}/bussos?schema=public`;
  if (!baseUrl) return fallback;
  try {
    const url = new URL(baseUrl);
    url.port = String(port);
    if (host) {
      url.hostname = host;
    }
    return url.toString();
  } catch {
    return fallback;
  }
}

/**
 * Format a PostgreSQL URL for embedded PGlite socket servers.
 * PGlite shares one backend session across TCP connections, so Prisma must
 * disable named prepared statements (pgbouncer=true) and limit pool size to 1
 * to prevent `42P05: prepared statement "s0" already exists` across requests/processes.
 */
export function formatPGliteDatabaseUrl(baseUrl, port, host = DEFAULT_PG_HOST) {
  const rewritten = rewriteDatabaseUrl(baseUrl, port, host);
  const url = new URL(rewritten);
  if (!url.searchParams.has("pgbouncer")) {
    url.searchParams.set("pgbouncer", "true");
  }
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set("connection_limit", "1");
  }
  return url.toString();
}

export function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM";
  }
}

export function checkTcpOpen(host, port, timeoutMs = 600) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeoutMs);
    sock.on("connect", () => finish(true));
    sock.on("timeout", () => finish(false));
    sock.on("error", () => finish(false));
  });
}

export function waitForTcpPort(port, host = DEFAULT_PG_HOST, timeoutMs = 15000, watchChild = null) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    let finished = false;
    let timer = null;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (watchChild) {
        watchChild.off("exit", onExit);
        watchChild.off("error", onChildError);
      }
    };

    const fail = (err) => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(err);
    };

    const onExit = (code, signal) => {
      fail(
        new Error(
          `Database process exited before ${host}:${port} became ready (code=${code ?? "null"}, signal=${signal ?? "none"})`
        )
      );
    };

    const onChildError = (err) => {
      fail(err);
    };

    if (watchChild) {
      if (watchChild.exitCode !== null || watchChild.signalCode !== null) {
        onExit(watchChild.exitCode, watchChild.signalCode);
        return;
      }
      watchChild.on("exit", onExit);
      watchChild.on("error", onChildError);
    }

    const check = () => {
      if (finished) return;
      const sock = net.connect({ port, host });
      sock.on("connect", () => {
        if (finished) {
          sock.destroy();
          return;
        }
        finished = true;
        sock.end();
        cleanup();
        resolve();
      });
      sock.on("error", () => {
        sock.destroy();
        if (finished) return;
        if (Date.now() - start >= timeoutMs) {
          fail(new Error(`Timed out waiting for ${host}:${port}`));
        } else {
          timer = setTimeout(check, 200);
        }
      });
    };

    check();
  });
}

function buildPgStartupPacket(user, database) {
  const params = Buffer.from(`user\0${user}\0database\0${database}\0\0`, "utf8");
  const packet = Buffer.allocUnsafe(8 + params.length);
  packet.writeInt32BE(packet.length, 0);
  packet.writeInt32BE(196608, 4); // PostgreSQL protocol 3.0
  params.copy(packet, 8);
  return packet;
}

function buildPgPasswordMessage(payload) {
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
  const packet = Buffer.allocUnsafe(5 + body.length);
  packet[0] = 0x70; // 'p'
  packet.writeInt32BE(4 + body.length, 1);
  body.copy(packet, 5);
  return packet;
}

function parsePgErrorFields(payload) {
  const fields = {};
  let offset = 0;
  while (offset < payload.length) {
    const code = payload[offset];
    if (code === 0) break;
    const end = payload.indexOf(0, offset + 1);
    if (end === -1) break;
    fields[String.fromCharCode(code)] = payload.subarray(offset + 1, end).toString("utf8");
    offset = end + 1;
  }
  return fields;
}

function hmacSha256(key, data) {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function sha256(data) {
  return crypto.createHash("sha256").update(data).digest();
}

function xorBuffers(a, b) {
  const out = Buffer.allocUnsafe(a.length);
  for (let i = 0; i < a.length; i += 1) {
    out[i] = a[i] ^ b[i];
  }
  return out;
}

function parseScramParams(str) {
  const result = {};
  for (const part of str.split(",")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      result[part.slice(0, idx)] = part.slice(idx + 1);
    }
  }
  return result;
}

/**
 * Probe a PostgreSQL endpoint with the exact wire protocol v3 startup & authentication flow.
 * Distinguishes PGlite / matching Postgres credentials from unrelated Postgres instances (P1000/P1003) or non-PG listeners.
 */
export function probePostgresAuth(connectionString, timeoutMs = 2500) {
  const parsed = parseDatabaseUrl(connectionString);
  if (!parsed) {
    return Promise.resolve({ ok: false, reason: "invalid_url", message: "Invalid DATABASE_URL" });
  }

  return new Promise((resolve) => {
    const sock = net.connect({ host: parsed.hostname, port: parsed.port });
    let settled = false;
    let buffer = Buffer.alloc(0);
    let authMethod = "unknown";
    let authSucceeded = false;

    // SCRAM-SHA-256 state
    let scramClientNonce = "";
    let scramClientFirstBare = "";
    let scramExpectedServerSig = "";

    const finish = (result) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(result);
    };

    sock.setTimeout(timeoutMs);

    sock.on("timeout", () => {
      finish({ ok: false, reason: "timeout", message: `Timed out probing ${parsed.hostname}:${parsed.port}` });
    });

    sock.on("error", (err) => {
      const code = err?.code || "";
      const reason = code === "ECONNREFUSED" ? "connection_refused" : "socket_error";
      finish({ ok: false, reason, code, message: err?.message || "Socket error" });
    });

    sock.on("close", () => {
      if (!settled) {
        finish({ ok: false, reason: "closed_unexpectedly", message: "Connection closed before authentication completed" });
      }
    });

    sock.on("connect", () => {
      sock.write(buildPgStartupPacket(parsed.username, parsed.database));
    });

    sock.on("data", (chunk) => {
      if (settled) return;
      buffer = Buffer.concat([buffer, chunk]);

      while (buffer.length >= 5) {
        const msgType = String.fromCharCode(buffer[0]);
        const msgLen = buffer.readInt32BE(1);
        if (msgLen < 4 || msgLen > 1024 * 1024) {
          finish({ ok: false, reason: "protocol_mismatch", message: "Non-PostgreSQL response header" });
          return;
        }
        if (buffer.length < 1 + msgLen) break;

        const payload = buffer.subarray(5, 1 + msgLen);
        buffer = buffer.subarray(1 + msgLen);

        if (msgType === "R" && payload.length >= 4) {
          const authCode = payload.readInt32BE(0);
          if (authCode === 0) {
            authSucceeded = true;
            if (authMethod === "unknown") authMethod = "trust";
          } else if (authCode === 3) {
            authMethod = "cleartext";
            sock.write(buildPgPasswordMessage(`${parsed.password}\0`));
          } else if (authCode === 5 && payload.length >= 8) {
            authMethod = "md5";
            const salt = payload.subarray(4, 8);
            const inner = crypto
              .createHash("md5")
              .update(`${parsed.password}${parsed.username}`, "utf8")
              .digest("hex");
            const outer = crypto
              .createHash("md5")
              .update(Buffer.concat([Buffer.from(inner, "utf8"), salt]))
              .digest("hex");
            sock.write(buildPgPasswordMessage(`md5${outer}\0`));
          } else if (authCode === 10) {
            authMethod = "scram-sha-256";
            const mechanisms = payload.subarray(4).toString("utf8").split("\0").filter(Boolean);
            if (!mechanisms.includes("SCRAM-SHA-256")) {
              finish({ ok: false, reason: "unsupported_auth", message: `Unsupported SASL mechanisms: ${mechanisms.join(", ")}` });
              return;
            }
            scramClientNonce = crypto.randomBytes(18).toString("base64");
            scramClientFirstBare = `n=,r=${scramClientNonce}`;
            const clientFirst = Buffer.from(`n,,${scramClientFirstBare}`, "utf8");
            const mechBuf = Buffer.from("SCRAM-SHA-256\0", "utf8");
            const saslInit = Buffer.allocUnsafe(mechBuf.length + 4 + clientFirst.length);
            mechBuf.copy(saslInit, 0);
            saslInit.writeInt32BE(clientFirst.length, mechBuf.length);
            clientFirst.copy(saslInit, mechBuf.length + 4);
            sock.write(buildPgPasswordMessage(saslInit));
          } else if (authCode === 11) {
            const serverFirst = payload.subarray(4).toString("utf8");
            const params = parseScramParams(serverFirst);
            if (!params.r || !params.s || !params.i || !params.r.startsWith(scramClientNonce)) {
              finish({ ok: false, reason: "auth_failed", message: "Invalid SCRAM server challenge" });
              return;
            }
            const salt = Buffer.from(params.s, "base64");
            const iterations = Number(params.i);
            const saltedPassword = crypto.pbkdf2Sync(parsed.password, salt, iterations, 32, "sha256");
            const clientKey = hmacSha256(saltedPassword, "Client Key");
            const storedKey = sha256(clientKey);
            const clientFinalWithoutProof = `c=biws,r=${params.r}`;
            const authMessage = `${scramClientFirstBare},${serverFirst},${clientFinalWithoutProof}`;
            const clientSignature = hmacSha256(storedKey, authMessage);
            const clientProof = xorBuffers(clientKey, clientSignature);
            const serverKey = hmacSha256(saltedPassword, "Server Key");
            scramExpectedServerSig = hmacSha256(serverKey, authMessage).toString("base64");
            const clientFinal = `${clientFinalWithoutProof},p=${clientProof.toString("base64")}`;
            sock.write(buildPgPasswordMessage(clientFinal));
          } else if (authCode === 12) {
            const serverFinal = payload.subarray(4).toString("utf8");
            const params = parseScramParams(serverFinal);
            if (params.v !== scramExpectedServerSig) {
              finish({ ok: false, reason: "auth_failed", message: "SCRAM server signature mismatch" });
              return;
            }
          } else {
            finish({ ok: false, reason: "unsupported_auth", message: `Unsupported PostgreSQL auth code ${authCode}` });
            return;
          }
        } else if (msgType === "E") {
          const fields = parsePgErrorFields(payload);
          const sqlState = fields.C || "";
          const reason =
            sqlState === "28P01" || sqlState === "28000"
              ? "auth_failed"
              : sqlState === "3D000"
                ? "db_missing"
                : "pg_error";
          finish({
            ok: false,
            reason,
            code: sqlState,
            message: fields.M || "PostgreSQL error",
          });
          return;
        } else if (msgType === "Z") {
          if (authSucceeded) {
            try {
              sock.write(Buffer.from([0x58, 0x00, 0x00, 0x00, 0x04])); // Terminate ('X')
            } catch {
              // ignore
            }
            finish({ ok: true, method: authMethod });
            return;
          }
        } else if (!["S", "K", "N"].includes(msgType)) {
          finish({ ok: false, reason: "protocol_mismatch", message: `Unexpected protocol message '${msgType}'` });
          return;
        }
      }
    });
  });
}

export function getPgStatePath(cwd = process.cwd()) {
  return path.resolve(cwd, PG_STATE_FILENAME);
}

export function writeActivePgState(cwd, state) {
  const statePath = getPgStatePath(cwd);
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), "utf8");
  return statePath;
}

export function clearActivePgState(cwd = process.cwd(), expectedPid = null) {
  const statePath = getPgStatePath(cwd);
  if (!fs.existsSync(statePath)) return;
  try {
    if (expectedPid != null) {
      const parsed = JSON.parse(fs.readFileSync(statePath, "utf8"));
      if (parsed.pid !== expectedPid) return;
    }
    fs.unlinkSync(statePath);
  } catch {
    // ignore cleanup failures
  }
}

export async function readActivePgState(cwd = process.cwd()) {
  const statePath = getPgStatePath(cwd);
  if (!fs.existsSync(statePath)) return null;

  try {
    const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
    if (!state || !isProcessAlive(Number(state.pid)) || !Number.isInteger(state.port)) {
      clearActivePgState(cwd);
      return null;
    }
    const open = await checkTcpOpen(state.host || DEFAULT_PG_HOST, state.port, 500);
    if (!open) {
      clearActivePgState(cwd);
      return null;
    }
    return state;
  } catch {
    clearActivePgState(cwd);
    return null;
  }
}

/**
 * Resolve child environment for scripts (db:push, db:seed, dev:web, dev:server).
 * Injects the active local PGlite URL when local-pg is running on a fallback port,
 * while strictly honoring explicit shell overrides and non-loopback external DB URLs.
 */
export async function resolveChildDatabaseEnv(cwd = process.cwd(), baseEnv = process.env) {
  const { env, explicitKeys } = loadEnvWithDefaults(cwd, baseEnv);
  if (explicitKeys.has("DATABASE_URL")) {
    if (!explicitKeys.has("DIRECT_URL")) {
      env.DIRECT_URL = env.DATABASE_URL;
    }
    return { env, source: "explicit_env" };
  }

  const parsed = parseDatabaseUrl(env.DATABASE_URL);
  if (parsed && !parsed.isLoopback) {
    return { env, source: "remote_env" };
  }

  const active = await readActivePgState(cwd);
  if (active) {
    const host = active.host || DEFAULT_PG_HOST;
    env.DATABASE_URL = formatPGliteDatabaseUrl(env.DATABASE_URL, active.port, host);
    env.DIRECT_URL = rewriteDatabaseUrl(env.DIRECT_URL || env.DATABASE_URL, active.port, host);
    env.PGPORT = String(active.port);
    return { env, source: "active_local_pg", active };
  }

  return { env, source: "dotenv_or_default" };
}

/**
 * Start an embedded PGlite socket server, automatically falling back to free ports
 * when the preferred port fails with EACCES / EADDRINUSE / EPERM.
 */
export async function startPGliteServerWithFallback({
  dataDir,
  preferredPort = DEFAULT_PG_PORT,
  host = DEFAULT_PG_HOST,
  maxConnections = 25,
  strictPort = false,
  candidatePorts = DEFAULT_PG_CANDIDATES,
  baseDatabaseUrl = DEFAULT_DEV_ENV.DATABASE_URL,
  logger = console,
}) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;

  const queue = strictPort
    ? [preferredPort]
    : Array.from(new Set([preferredPort, ...candidatePorts]));

  let lastPortErr = null;
  try {
    for (const candidatePort of queue) {
      // Instantiate a fresh PGLiteSocketServer per attempt because PGLiteSocketServer
      // retains internal `this.server` even when listen() fails.
      const server = new PGLiteSocketServer({
        db,
        port: candidatePort,
        host,
        maxConnections,
      });

      try {
        await server.start();
        const conn = server.getServerConn();
        const boundPort = Number(conn.split(":").pop());
        if (candidatePort !== preferredPort) {
          logger.log?.(
            `[BusSOS Local PG] Preferred port ${preferredPort} unavailable (${lastPortErr?.code || "in use"}); using fallback port ${boundPort}`
          );
        }
        return {
          db,
          server,
          host,
          port: boundPort,
          fallbackUsed: boundPort !== preferredPort,
          preferredPortError: lastPortErr,
          databaseUrl: formatPGliteDatabaseUrl(baseDatabaseUrl, boundPort, host),
          directUrl: rewriteDatabaseUrl(baseDatabaseUrl, boundPort, host),
        };
      } catch (err) {
        try {
          await server.stop();
        } catch {
          // ignore cleanup of failed server
        }
        if (err && RETRYABLE_LISTEN_CODES.has(err.code)) {
          lastPortErr = err;
          if (!strictPort) {
            logger.warn?.(
              `[BusSOS Local PG] Port ${candidatePort} unavailable (${err.code}); trying next port...`
            );
            continue;
          }
        }
        throw err;
      }
    }

    throw lastPortErr || new Error(`No available TCP ports to start PGlite on ${host}`);
  } catch (err) {
    await db.close().catch(() => undefined);
    throw err;
  }
}

export function findFreeTcpPort(
  preferredPort = 3000,
  host = DEFAULT_PG_HOST,
  fallbackPorts = [3001, 3002, 3003, 3004, 3005, 0]
) {
  const candidates = Array.from(new Set([preferredPort, ...fallbackPorts]));

  const tryListen = (port) =>
    new Promise((resolve, reject) => {
      const srv = net.createServer();
      srv.unref();
      srv.on("error", (err) => {
        srv.close(() => undefined);
        reject(err);
      });
      srv.listen(port, host, () => {
        const addr = srv.address();
        const bound = typeof addr === "object" && addr ? addr.port : port;
        srv.close((closeErr) => {
          if (closeErr) reject(closeErr);
          else resolve(bound);
        });
      });
    });

  return (async () => {
    let lastErr = null;
    for (const candidate of candidates) {
      try {
        return await tryListen(candidate);
      } catch (err) {
        if (err && RETRYABLE_LISTEN_CODES.has(err.code)) {
          lastErr = err;
          continue;
        }
        throw err;
      }
    }
    throw lastErr || new Error(`Unable to bind any TCP port on ${host}`);
  })();
}

function getLatestMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return stat.mtimeMs;
  let max = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const full = path.join(targetPath, entry.name);
    max = Math.max(max, getLatestMtimeMs(full));
  }
  return max;
}

export function runCommand(commandLine, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(commandLine, {
      stdio: "inherit",
      shell: true,
      ...options,
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command "${commandLine}" failed with exit code ${code}`));
    });
  });
}

export function killProcessTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const pid = child.pid;
  if (!pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
}

export async function ensureWorkspaceGenerated(cwd = process.cwd(), env = process.env) {
  const sharedSrcDir = path.resolve(cwd, "packages/shared/src");
  const sharedDistIndex = path.resolve(cwd, "packages/shared/dist/index.js");
  if (fs.existsSync(sharedSrcDir)) {
    const distMtime = fs.existsSync(sharedDistIndex) ? fs.statSync(sharedDistIndex).mtimeMs : 0;
    const srcMtime = getLatestMtimeMs(sharedSrcDir);
    if (distMtime === 0 || srcMtime > distMtime) {
      await runCommand("npm --workspace=packages/shared run build", { cwd, env });
    }
  }

  const prismaCli = path.resolve(cwd, "node_modules/prisma");
  const prismaSchema = path.resolve(cwd, "prisma/schema.prisma");
  const generatedDefault = path.resolve(cwd, "node_modules/.prisma/client/default.js");
  if (fs.existsSync(prismaCli) && fs.existsSync(prismaSchema)) {
    const genMtime = fs.existsSync(generatedDefault) ? fs.statSync(generatedDefault).mtimeMs : 0;
    const schemaMtime = fs.statSync(prismaSchema).mtimeMs;
    if (genMtime === 0 || schemaMtime > genMtime) {
      await runCommand("npx prisma generate --schema=prisma/schema.prisma", { cwd, env });
    }
  }
}
