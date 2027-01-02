import express from "express";
import "dotenv/config";
import userRoutes from "./routes/users.js";
import videoRoutes from "./routes/videos.js";
import commentRoutes from "./routes/comments.js";
import authRoutes from "./routes/auth.js";
import errorHandler from "./middleware/ErrorHandler.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import { prisma } from "./db/client.js";
import { migrateDatabase } from "./db/migrate.js";
import { readFileSync } from "node:fs";
import { log, requestLogger } from "./utils/log.js";

const app = express();

// Middleware setup
app.use(requestLogger);
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// Health check for the load balancer: 200 only when this server can query
// the database, so the ALB stops sending traffic to an instance that lost it.
const dbReachable = () =>
  Promise.race([
    prisma.$queryRaw`SELECT 1`.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 2_000).unref()),
  ]).catch(() => false);

// Which build is answering: the git commit the golden image was built from
// (/opt/streamly/VERSION, written by Ansible), or "dev" on a laptop. During a
// rolling deploy, some requests show the old version and some the new one.
const version = (() => {
  try {
    return readFileSync(new URL("../VERSION", import.meta.url), "utf8").trim() || "dev";
  } catch {
    return "dev";
  }
})();

app.get("/api/health", async (req, res) => {
  const dbUp = await dbReachable();
  res.set("Cache-Control", "no-store");
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded", db: dbUp, version });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/comments", commentRoutes);

// Unknown API routes
app.use("/api", (req, res) => {
  res.status(404).json({ title: "Not Found", message: "Route not found" });
});

// Custom error handler middleware
app.use(errorHandler);

// Bring the database schema up to date, then start accepting requests.
const port = process.env.PORT || 5001;
try {
  await migrateDatabase();
  await prisma.$queryRaw`SELECT 1`;
  log.info("Connected to DB", { version });
} catch (err) {
  log.error("Database not ready", { err });
  process.exit(1); // systemd restarts the service and tries again
}

const server = app.listen(port, () => log.info("Server listening", { port: Number(port) }));

// Graceful shutdown: when the Auto Scaling group replaces this instance,
// systemd sends SIGTERM. Stop accepting connections, let in-flight requests
// finish, then close the database connections.
const shutdown = (signal) => {
  log.info("Shutting down gracefully", { signal });
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  // Don't hang forever if a connection never closes.
  setTimeout(() => process.exit(1), 25_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
