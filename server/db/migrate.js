// Applies pending migrations (prisma/migrations) before the server accepts
// requests. Safe with several instances starting at once: Prisma takes a
// PostgreSQL advisory lock, so only one applies them and the others wait.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

export const migrateDatabase = () =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [prismaCli, "migrate", "deploy"], {
      stdio: "inherit",
      // prisma.config.js builds the URL (with TLS) from the same environment.
      env: { ...process.env, CHECKPOINT_DISABLE: "1" }, // no update checks against Prisma's servers
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`prisma migrate deploy exited with code ${code}`))
    );
  });
