import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import userRoutes from "./routes/users.js";
import videoRoutes from "./routes/videos.js";
import commentRoutes from "./routes/comments.js";
import authRoutes from "./routes/auth.js";
import errorHandler from "./middleware/ErrorHandler.js";
import cookieParser from "cookie-parser";
import cors from "cors";

dotenv.config();
const app = express();

// Middleware setup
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

// Health check for the load balancer: 200 only when this server can reach the
// database, so the ALB stops sending traffic to an instance that lost MongoDB.
app.get("/api/health", (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.set("Cache-Control", "no-store");
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded", db: dbUp });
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

// Connect to MongoDB first, then start accepting requests
const port = process.env.PORT || 5001;
mongoose
  .connect(process.env.MONGO)
  .then(() => {
    console.log("Connected to DB!");
    const server = app.listen(port, () => console.log(`Server running on port ${port}`));

    // Graceful shutdown: when the Auto Scaling group replaces this instance,
    // systemd sends SIGTERM. Stop accepting connections, let in-flight requests
    // finish, then close the database connection.
    const shutdown = (signal) => {
      console.log(`${signal} received, shutting down gracefully`);
      server.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
      });
      // Don't hang forever if a connection never closes.
      setTimeout(() => process.exit(1), 25_000).unref();
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  })
  .catch((err) => {
    console.error("Failed to connect to DB:", err);
    process.exit(1);
  });
