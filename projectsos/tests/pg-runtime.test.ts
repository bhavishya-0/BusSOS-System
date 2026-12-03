import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterEach, describe, expect, it } from "vitest";
import {
  clearActivePgState,
  findFreeTcpPort,
  formatPGliteDatabaseUrl,
  loadEnvWithDefaults,
  parseDatabaseUrl,
  parseDotEnvContent,
  probePostgresAuth,
  readActivePgState,
  resolveChildDatabaseEnv,
  rewriteDatabaseUrl,
  startPGliteServerWithFallback,
  waitForTcpPort,
  writeActivePgState,
} from "../scripts/pg-runtime.mjs";

const tempDirs: string[] = [];
const openServers: net.Server[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function listenDummyTcp(host = "127.0.0.1", port = 0): Promise<{ server: net.Server; port: number }> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on("error", reject);
    server.listen(port, host, () => {
      openServers.push(server);
      const addr = server.address();
      resolve({ server, port: typeof addr === "object" && addr ? addr.port : port });
    });
  });
}

function encodePgMessage(typeByte: string, payload: Buffer): Buffer {
  const buf = Buffer.allocUnsafe(5 + payload.length);
  buf[0] = typeByte.charCodeAt(0);
  buf.writeInt32BE(4 + payload.length, 1);
  payload.copy(buf, 5);
  return buf;
}

function encodePgAuthInt(code: number, extra: Buffer = Buffer.alloc(0)): Buffer {
  const payload = Buffer.allocUnsafe(4 + extra.length);
  payload.writeInt32BE(code, 0);
  extra.copy(payload, 4);
  return encodePgMessage("R", payload);
}

function encodePgError(sqlState: string, message: string): Buffer {
  const payload = Buffer.from(`SERROR\0C${sqlState}\0M${message}\0\0`, "utf8");
  return encodePgMessage("E", payload);
}

function startMockPgServer(
  mode: "trust" | "cleartext" | "md5" | "scram" | "db_missing" | "http_garbage",
  expectedPassword = "secret"
): Promise<{ server: net.Server; port: number }> {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => {
      let buf = Buffer.alloc(0);
      let stage = "startup";
      let md5Salt = Buffer.from([0x11, 0x22, 0x33, 0x44]);
      let scramClientNonce = "";
      let scramClientFirstBare = "";
      let scramServerNonce = "mockServerNonce123";
      let scramServerFirst = "";
      const scramSalt = Buffer.from("mock-salt-bytes!");
      const scramIter = 4096;

      socket.on("data", (chunk) => {
        buf = Buffer.concat([buf, chunk]);

        if (mode === "http_garbage") {
          socket.write("HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK");
          socket.end();
          return;
        }

        if (stage === "startup") {
          if (buf.length < 8) return;
          const len = buf.readInt32BE(0);
          if (buf.length < len) return;
          const startupBody = buf.subarray(8, len).toString("utf8");
          buf = buf.subarray(len);

          if (mode === "db_missing") {
            socket.write(encodePgError("3D000", 'database "bussos" does not exist'));
            socket.end();
            return;
          }
          if (mode === "trust") {
            socket.write(encodePgAuthInt(0));
            socket.write(encodePgMessage("Z", Buffer.from("I")));
            stage = "ready";
            return;
          }
          if (mode === "cleartext") {
            socket.write(encodePgAuthInt(3));
            stage = "password";
            return;
          }
          if (mode === "md5") {
            md5Salt = Buffer.from([0xaa, 0xbb, 0xcc, 0xdd]);
            socket.write(encodePgAuthInt(5, md5Salt));
            stage = "password";
            return;
          }
          if (mode === "scram") {
            const mechs = Buffer.from("SCRAM-SHA-256\0\0", "utf8");
            socket.write(encodePgAuthInt(10, mechs));
            stage = "sasl_init";
            // Reference startupBody to satisfy strict unused vars
            void startupBody;
            return;
          }
        }

        while (buf.length >= 5) {
          const msgType = String.fromCharCode(buf[0]);
          const msgLen = buf.readInt32BE(1);
          if (buf.length < 1 + msgLen) break;
          const payload = buf.subarray(5, 1 + msgLen);
          buf = buf.subarray(1 + msgLen);

          if (msgType === "X") {
            socket.end();
            return;
          }

          if (stage === "password" && msgType === "p") {
            const supplied = payload.toString("utf8").replace(/\0$/, "");
            let valid = false;
            if (mode === "cleartext") {
              valid = supplied === expectedPassword;
            } else if (mode === "md5") {
              const inner = crypto
                .createHash("md5")
                .update(`${expectedPassword}postgres`, "utf8")
                .digest("hex");
              const expected =
                "md5" +
                crypto
                  .createHash("md5")
                  .update(Buffer.concat([Buffer.from(inner, "utf8"), md5Salt]))
                  .digest("hex");
              valid = supplied === expected;
            }
            if (valid) {
              socket.write(encodePgAuthInt(0));
              socket.write(encodePgMessage("Z", Buffer.from("I")));
              stage = "ready";
            } else {
              socket.write(encodePgError("28P01", "password authentication failed for user \"postgres\""));
              socket.end();
            }
          } else if (stage === "sasl_init" && msgType === "p") {
            const nul = payload.indexOf(0);
            const initLen = payload.readInt32BE(nul + 1);
            const clientFirst = payload.subarray(nul + 5, nul + 5 + initLen).toString("utf8");
            scramClientFirstBare = clientFirst.slice(3); // strip "n,,"
            scramClientNonce = scramClientFirstBare.split("r=")[1];
            const fullNonce = `${scramClientNonce}${scramServerNonce}`;
            scramServerFirst = `r=${fullNonce},s=${scramSalt.toString("base64")},i=${scramIter}`;
            socket.write(encodePgAuthInt(11, Buffer.from(scramServerFirst, "utf8")));
            stage = "sasl_final";
          } else if (stage === "sasl_final" && msgType === "p") {
            const clientFinal = payload.toString("utf8");
            const pIdx = clientFinal.lastIndexOf(",p=");
            const clientFinalWithoutProof = clientFinal.slice(0, pIdx);
            const proofB64 = clientFinal.slice(pIdx + 3);
            const authMessage = `${scramClientFirstBare},${scramServerFirst},${clientFinalWithoutProof}`;

            const saltedPassword = crypto.pbkdf2Sync(expectedPassword, scramSalt, scramIter, 32, "sha256");
            const clientKey = crypto.createHmac("sha256", saltedPassword).update("Client Key").digest();
            const storedKey = crypto.createHash("sha256").update(clientKey).digest();
            const clientSig = crypto.createHmac("sha256", storedKey).update(authMessage).digest();
            const expectedProof = Buffer.allocUnsafe(clientKey.length);
            for (let i = 0; i < clientKey.length; i += 1) {
              expectedProof[i] = clientKey[i] ^ clientSig[i];
            }

            if (proofB64 === expectedProof.toString("base64")) {
              const serverKey = crypto.createHmac("sha256", saltedPassword).update("Server Key").digest();
              const serverSig = crypto.createHmac("sha256", serverKey).update(authMessage).digest("base64");
              socket.write(encodePgAuthInt(12, Buffer.from(`v=${serverSig}`, "utf8")));
              socket.write(encodePgAuthInt(0));
              socket.write(encodePgMessage("Z", Buffer.from("I")));
              stage = "ready";
            } else {
              socket.write(encodePgError("28P01", "password authentication failed for user \"postgres\""));
              socket.end();
            }
          }
        }
      });
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      openServers.push(server);
      const addr = server.address();
      resolve({ server, port: typeof addr === "object" && addr ? addr.port : 0 });
    });
  });
}

afterEach(async () => {
  while (openServers.length > 0) {
    const srv = openServers.pop()!;
    await new Promise<void>((res) => srv.close(() => res()));
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("BusSOS Local PG Runtime & Port Fallback", () => {
  it("parses .env files cleanly and respects explicit shell overrides", () => {
    const dir = makeTempDir("bussos-env-");
    fs.writeFileSync(
      path.join(dir, ".env"),
      [
        "# Comment line",
        'DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public"',
        "JWT_SECRET='custom-secret-from-dotenv'",
        "export SERVER_PORT=4100 # inline comment",
      ].join("\n"),
      "utf8"
    );

    const { env, explicitKeys, hasDotEnv } = loadEnvWithDefaults(dir, {
      SERVER_PORT: "4999",
    });

    expect(hasDotEnv).toBe(true);
    expect(explicitKeys.has("SERVER_PORT")).toBe(true);
    expect(explicitKeys.has("DATABASE_URL")).toBe(false);
    expect(env.SERVER_PORT).toBe("4999");
    expect(env.JWT_SECRET).toBe("custom-secret-from-dotenv");
    expect(env.DATABASE_URL).toBe("postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public");

    const parsed = parseDotEnvContent('FOO="bar"\nBAZ=qux');
    expect(parsed).toEqual({ FOO: "bar", BAZ: "qux" });
  });

  it("parses and rewrites PostgreSQL URLs while detecting loopback vs remote hosts", () => {
    const local = parseDatabaseUrl("postgresql://postgres:secret@127.0.0.1:5432/bussos?schema=public");
    expect(local?.isLoopback).toBe(true);
    expect(local?.port).toBe(5432);
    expect(local?.password).toBe("secret");

    const localhost = parseDatabaseUrl("postgresql://user:pass@localhost:5432/mydb");
    expect(localhost?.isLoopback).toBe(true);

    const remote = parseDatabaseUrl("postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech:5432/bussos");
    expect(remote?.isLoopback).toBe(false);

    const rewritten = rewriteDatabaseUrl(
      "postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public",
      5439
    );
    expect(rewritten).toBe("postgresql://postgres:postgres@127.0.0.1:5439/bussos?schema=public");
  });

  it("falls back automatically when preferred port and secondary ports are occupied", async () => {
    const blocker1 = await listenDummyTcp();
    const blocker2 = await listenDummyTcp();
    const dataDir = path.join(makeTempDir("bussos-pg-"), "pgdata");

    const started = await startPGliteServerWithFallback({
      dataDir,
      preferredPort: blocker1.port,
      candidatePorts: [blocker1.port, blocker2.port, 0],
      logger: { log: () => undefined, warn: () => undefined },
    });

    try {
      expect(started.port).toBeGreaterThan(0);
      expect(started.port).not.toBe(blocker1.port);
      expect(started.port).not.toBe(blocker2.port);
      expect(started.fallbackUsed).toBe(true);

      const probe = await probePostgresAuth(started.databaseUrl);
      expect(probe.ok).toBe(true);
    } finally {
      await started.server.stop();
      await started.db.close();
    }
  }, 30_000);

  it("rejects immediately in strictPort mode when preferred port is occupied", async () => {
    const blocker = await listenDummyTcp();
    const dataDir = path.join(makeTempDir("bussos-pg-strict-"), "pgdata");

    await expect(
      startPGliteServerWithFallback({
        dataDir,
        preferredPort: blocker.port,
        strictPort: true,
        logger: { log: () => undefined, warn: () => undefined },
      })
    ).rejects.toThrow();
  }, 30_000);

  it("handles EACCES/occupied port 5432 seamlessly via fallback", async () => {
    const dataDir = path.join(makeTempDir("bussos-pg-5432-"), "pgdata");
    const started = await startPGliteServerWithFallback({
      dataDir,
      preferredPort: 5432,
      logger: { log: () => undefined, warn: () => undefined },
    });

    try {
      expect(started.port).toBeGreaterThan(0);
      const probe = await probePostgresAuth(started.databaseUrl);
      expect(probe.ok).toBe(true);
    } finally {
      await started.server.stop();
      await started.db.close();
    }
  }, 30_000);

  it("accurately probes trust, cleartext, md5, scram-sha-256, missing DB, and non-PG TCP endpoints", async () => {
    const trustSrv = await startMockPgServer("trust");
    expect((await probePostgresAuth(`postgresql://postgres:any@127.0.0.1:${trustSrv.port}/bussos`)).ok).toBe(true);

    const clearSrv = await startMockPgServer("cleartext", "correct-pw");
    expect((await probePostgresAuth(`postgresql://postgres:correct-pw@127.0.0.1:${clearSrv.port}/bussos`)).ok).toBe(true);
    const clearBad = await probePostgresAuth(`postgresql://postgres:wrong-pw@127.0.0.1:${clearSrv.port}/bussos`);
    expect(clearBad.ok).toBe(false);
    expect(clearBad.reason).toBe("auth_failed");

    const md5Srv = await startMockPgServer("md5", "md5-pw");
    expect((await probePostgresAuth(`postgresql://postgres:md5-pw@127.0.0.1:${md5Srv.port}/bussos`)).ok).toBe(true);
    const md5Bad = await probePostgresAuth(`postgresql://postgres:wrong@127.0.0.1:${md5Srv.port}/bussos`);
    expect(md5Bad.ok).toBe(false);
    expect(md5Bad.reason).toBe("auth_failed");

    const scramSrv = await startMockPgServer("scram", "scram-pw");
    const scramOk = await probePostgresAuth(`postgresql://postgres:scram-pw@127.0.0.1:${scramSrv.port}/bussos`);
    expect(scramOk).toEqual({ ok: true, method: "scram-sha-256" });
    const scramBad = await probePostgresAuth(`postgresql://postgres:wrong@127.0.0.1:${scramSrv.port}/bussos`);
    expect(scramBad.ok).toBe(false);
    expect(scramBad.reason).toBe("auth_failed");

    const missingDbSrv = await startMockPgServer("db_missing");
    const missingDb = await probePostgresAuth(`postgresql://postgres:postgres@127.0.0.1:${missingDbSrv.port}/bussos`);
    expect(missingDb.ok).toBe(false);
    expect(missingDb.reason).toBe("db_missing");

    const httpSrv = await startMockPgServer("http_garbage");
    const httpProbe = await probePostgresAuth(`postgresql://postgres:postgres@127.0.0.1:${httpSrv.port}/bussos`);
    expect(httpProbe.ok).toBe(false);
    expect(httpProbe.reason).toBe("protocol_mismatch");

    const deadPort = await findFreeTcpPort(45123);
    const refused = await probePostgresAuth(`postgresql://postgres:postgres@127.0.0.1:${deadPort}/bussos`);
    expect(refused.ok).toBe(false);
    expect(refused.reason).toBe("connection_refused");
  });

  it("manages active PG state file and respects explicit and remote overrides", async () => {
    const dir = makeTempDir("bussos-state-");
    const listener = await listenDummyTcp();

    // 1. Live PID + open port -> resolves active state and injects into local env
    writeActivePgState(dir, {
      pid: process.pid,
      host: "127.0.0.1",
      port: listener.port,
      databaseUrl: `postgresql://postgres:postgres@127.0.0.1:${listener.port}/bussos?schema=public`,
      dataDir: path.join(dir, ".bussos-pgdata"),
    });

    const active = await readActivePgState(dir);
    expect(active?.port).toBe(listener.port);

    fs.writeFileSync(
      path.join(dir, ".env"),
      'DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public"\n',
      "utf8"
    );

    const localResolved = await resolveChildDatabaseEnv(dir, {});
    expect(localResolved.source).toBe("active_local_pg");
    expect(localResolved.env.DATABASE_URL).toBe(
      `postgresql://postgres:postgres@127.0.0.1:${listener.port}/bussos?schema=public&pgbouncer=true&connection_limit=1`
    );
    expect(localResolved.env.DIRECT_URL).toBe(
      `postgresql://postgres:postgres@127.0.0.1:${listener.port}/bussos?schema=public`
    );

    // 2. Explicit shell override must NOT be overridden
    const explicitResolved = await resolveChildDatabaseEnv(dir, {
      DATABASE_URL: "postgresql://custom:pw@127.0.0.1:5499/customdb",
    });
    expect(explicitResolved.source).toBe("explicit_env");
    expect(explicitResolved.env.DATABASE_URL).toBe("postgresql://custom:pw@127.0.0.1:5499/customdb");

    // 3. Remote .env URL must NOT be overridden
    fs.writeFileSync(
      path.join(dir, ".env"),
      'DATABASE_URL="postgresql://u:p@db.neon.tech:5432/bussos?sslmode=require"\n',
      "utf8"
    );
    const remoteResolved = await resolveChildDatabaseEnv(dir, {});
    expect(remoteResolved.source).toBe("remote_env");
    expect(remoteResolved.env.DATABASE_URL).toBe(
      "postgresql://u:p@db.neon.tech:5432/bussos?sslmode=require"
    );

    // 4. Stale dead PID invalidates and cleans up .bussos-pg.json
    writeActivePgState(dir, {
      pid: 99999999,
      host: "127.0.0.1",
      port: listener.port,
      databaseUrl: `postgresql://postgres:postgres@127.0.0.1:${listener.port}/bussos?schema=public`,
    });
    const stale = await readActivePgState(dir);
    expect(stale).toBeNull();
    expect(fs.existsSync(path.join(dir, ".bussos-pg.json"))).toBe(false);

    clearActivePgState(dir);
  });

  it("rejects immediately when a watched child process exits before the port opens", async () => {
    const fakeChild = new EventEmitter() as EventEmitter & {
      exitCode: number | null;
      signalCode: string | null;
    };
    fakeChild.exitCode = null;
    fakeChild.signalCode = null;

    const freePort = await findFreeTcpPort(46111);
    const promise = waitForTcpPort(freePort, "127.0.0.1", 10000, fakeChild);
    setTimeout(() => {
      fakeChild.exitCode = 1;
      fakeChild.emit("exit", 1, null);
    }, 30);

    await expect(promise).rejects.toThrow(/exited before 127\.0\.0\.1:/);
  });

  it("finds a free web TCP port when the preferred port is busy", async () => {
    const busy = await listenDummyTcp();
    const free = await findFreeTcpPort(busy.port, "127.0.0.1", [busy.port, 0]);
    expect(free).toBeGreaterThan(0);
    expect(free).not.toBe(busy.port);
  });

  it("prevents prepared statement 42P05 errors across multiple PrismaClient sessions on PGlite", async () => {
    const formatted = formatPGliteDatabaseUrl(
      "postgresql://postgres:postgres@127.0.0.1:5432/bussos?schema=public",
      5444
    );
    expect(formatted).toBe(
      "postgresql://postgres:postgres@127.0.0.1:5444/bussos?schema=public&pgbouncer=true&connection_limit=1"
    );

    const dataDir = path.join(makeTempDir("bussos-prisma-42p05-"), "pgdata");
    const started = await startPGliteServerWithFallback({
      dataDir,
      preferredPort: 5432,
      logger: { log: () => undefined, warn: () => undefined },
    });

    const client1 = new PrismaClient({ datasources: { db: { url: started.databaseUrl } } });
    const client2 = new PrismaClient({ datasources: { db: { url: started.databaseUrl } } });

    try {
      // Simulate seed.ts followed by concurrent API requests / HMR PrismaClient instances
      await client1.$queryRaw`SELECT 1 AS ok`;
      await client1.$disconnect();

      const results = await Promise.all([
        client2.$queryRaw`SELECT 1 AS ok`,
        client2.$queryRaw`SELECT 2 AS ok`,
      ]);
      expect(results).toHaveLength(2);
    } finally {
      await client1.$disconnect().catch(() => undefined);
      await client2.$disconnect().catch(() => undefined);
      await started.server.stop();
      await started.db.close();
    }
  }, 30_000);
});
