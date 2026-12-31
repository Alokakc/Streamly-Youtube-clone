// The one Prisma client of the app (it holds the connection pool).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../generated/prisma/client.ts";
import { databaseUrls, tlsOptions } from "./config.js";

const adapter = new PrismaPg({
  connectionString: databaseUrls().app,
  ssl: tlsOptions(),
  max: Number(process.env.DB_POOL_SIZE || 10), // per instance; db.t4g.micro allows ~80 connections
  connectionTimeoutMillis: 5_000, // fail instead of hanging when the DB is unreachable
  idleTimeoutMillis: 300_000,
});

export const prisma = new PrismaClient({
  adapter,
  // Password hashes are never loaded unless a query asks for them explicitly.
  omit: { user: { password: true } },
});

export { Prisma };
