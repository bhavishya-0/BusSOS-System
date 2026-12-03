import { spawn } from "node:child_process";
import { resolveChildDatabaseEnv } from "./pg-runtime.mjs";

const args = process.argv.slice(2);
const command = args
  .map((arg) => (/[\s"&|<>^()]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg))
  .join(" ")
  .trim();

if (!command) {
  console.error("Usage: node scripts/run-with-pg.mjs <command>");
  process.exit(1);
}

const cwd = process.cwd();
const { env } = await resolveChildDatabaseEnv(cwd, process.env);

const child = spawn(command, {
  cwd,
  env,
  stdio: "inherit",
  shell: true,
});

child.on("error", (err) => {
  console.error(`[BusSOS Exec] Failed to run "${command}":`, err);
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(typeof code === "number" ? code : 1);
});
