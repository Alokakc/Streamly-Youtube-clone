// Where the database is and how to reach it, in one place.
//
// Laptop:  DATABASE_URL in server/.env (local Postgres in Docker, no TLS)
// AWS:     DB_HOST, DB_PORT, DB_NAME from SSM; DB_USER, DB_PASSWORD from the
//          RDS-managed Secrets Manager secret (written to app.env at
//          service start by streamly-fetch-config); DB_SSL_CA = the RDS CA
//          bundle baked into the image.
import "dotenv/config";
import { readFileSync } from "node:fs";

// On AWS the password arrives base64-encoded (see streamly-fetch-config).
const password = () =>
  process.env.DB_PASSWORD_B64
    ? Buffer.from(process.env.DB_PASSWORD_B64, "base64").toString("utf8")
    : process.env.DB_PASSWORD;

const fromParts = () => {
  const { DB_HOST, DB_PORT = "5432", DB_NAME, DB_USER } = process.env;
  const DB_PASSWORD = password();
  if (!DB_HOST || !DB_NAME || !DB_USER || !DB_PASSWORD) return null;
  // The generated password may contain URL-special characters.
  const auth = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}`;
  return `postgresql://${auth}@${DB_HOST}:${DB_PORT}/${encodeURIComponent(DB_NAME)}`;
};

/**
 * app:     connection string for the app (TLS settings are passed separately, see tlsOptions)
 * migrate: the same for the Prisma CLI, with TLS in the URL. Its engine reads only the
 *          first certificate of sslcert, so db/migrate.js passes the server's own CA
 *          as DB_SSL_CA_MIGRATE; DB_SSL_CA works only when it holds a single CA.
 */
export const databaseUrls = ({ optional = false } = {}) => {
  const url = process.env.DATABASE_URL || fromParts();
  if (!url) {
    if (optional) return { app: "", migrate: "" };
    throw new Error("No database configured: set DATABASE_URL, or DB_HOST/DB_NAME/DB_USER/DB_PASSWORD");
  }
  const ca = process.env.DB_SSL_CA_MIGRATE || process.env.DB_SSL_CA;
  const migrate = ca ? `${url}${url.includes("?") ? "&" : "?"}sslmode=require&sslcert=${ca}&sslaccept=strict` : url;
  return { app: url, migrate };
};

// TLS for the app's connection pool: encrypted AND the server certificate is
// verified against the RDS CA bundle (protects against impersonation).
export const tlsOptions = () => {
  const ca = process.env.DB_SSL_CA;
  return ca ? { ca: readFileSync(ca, "utf8"), rejectUnauthorized: true } : undefined;
};
