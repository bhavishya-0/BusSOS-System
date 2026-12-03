import { ensureWorkspaceGenerated, loadEnvWithDefaults } from "./pg-runtime.mjs";

const cwd = process.cwd();
const { env } = loadEnvWithDefaults(cwd, process.env);

ensureWorkspaceGenerated(cwd, env).catch((err) => {
  console.error("[BusSOS Setup] Failed to prepare generated artifacts:", err);
  process.exit(1);
});
