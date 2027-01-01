// Server-side sessions: the browser's cookie holds a random 256-bit token;
// the database holds only its SHA-256 hash, the user and the expiry.
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./client.js";

export const SESSION_COOKIE = "sid";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days, then sign in again

const hash = (token) => createHash("sha256").update(token).digest("hex");

export const sessionCookieOptions = {
  httpOnly: true, // not readable by JavaScript, so XSS can't steal it
  sameSite: "strict", // never sent on requests started by other sites (CSRF)
  secure: process.env.NODE_ENV === "production", // HTTPS only (localhost dev is HTTP)
  path: "/",
};

export const createSession = async (userId) => {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: { id: hash(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  return token;
};

// The signed-in user's id, or null for a missing, unknown or expired session.
export const sessionUserId = async (token) => {
  if (!token || typeof token !== "string") return null;
  const session = await prisma.session.findUnique({
    where: { id: hash(token) },
    select: { userId: true, expiresAt: true },
  });
  return session && session.expiresAt > new Date() ? session.userId : null;
};

export const deleteSession = async (token) => {
  if (token && typeof token === "string") await prisma.session.deleteMany({ where: { id: hash(token) } });
};

export const deleteExpiredSessions = () =>
  prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
