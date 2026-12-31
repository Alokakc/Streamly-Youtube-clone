// Applies pending migrations (prisma/migrations) before the server accepts
// requests. Safe with several instances starting at once: Prisma takes a
// PostgreSQL advisory lock, so only one applies them and the others wait.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { databaseUrls } from "./config.js";
import { serverCaFile } from "./server-ca.js";

const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

// With TLS on (AWS), the migration engine gets a file with only the CA that
// anchors the server's certificate: it ignores all but the first certificate
// of a bundle (see server-ca.js).
const migrationCa = async () => {
  const caFile = process.env.DB_SSL_CA;
  if (!caFile) return {};
  const { hostname, port } = new URL(databaseUrls().app);
  const { file, subject } = await serverCaFile({ host: hostname, port: Number(port || 5432), caFile });
  console.log(`Database TLS verified; migrations trust "${subject}"`);
  return { DB_SSL_CA_MIGRATE: file };
};

export const migrateDatabase = async () => {
  const extraEnv = await migrationCa();
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [prismaCli, "migrate", "deploy"], {
      stdio: "inherit",
      // prisma.config.js builds the URL (with TLS) from the same environment.
      env: { ...process.env, ...extraEnv, CHECKPOINT_DISABLE: "1" }, // no update checks against Prisma's servers
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`prisma migrate deploy exited with code ${code}`))
    );
  });
};
