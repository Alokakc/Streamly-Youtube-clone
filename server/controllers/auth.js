import asyncHandler from "express-async-handler";
import { prisma } from "../db/client.js";
import { log } from "../utils/log.js";
import { toUser, userInclude } from "../db/serialize.js";
import { authorizeRequest, cognitoConfig, exchangeCode, logoutUrl } from "../auth/cognito.js";
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  createSession,
  deleteExpiredSessions,
  deleteSession,
  sessionCookieOptions,
} from "../db/sessions.js";

// Carries state, nonce and the PKCE verifier from /login to /callback. SameSite
// "lax" because the callback is a navigation coming from Cognito's site.
const LOGIN_COOKIE = "oauth_login";
const loginCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api/auth/callback",
};

const exists = async (where) => (await prisma.user.count({ where })) > 0;

// The app's profile for a Cognito user: found by Cognito id, else by the same
// (verified) email signed in another way (email/password vs Google), else new.
const profileFor = async (claims) => {
  const email = String(claims.email).toLowerCase();
  const bySub = await prisma.user.findUnique({ where: { cognitoSub: claims.sub }, include: userInclude });
  if (bySub) return bySub;

  const byEmail = await prisma.user.findUnique({ where: { email } });
  if (byEmail) {
    return prisma.user.update({ where: { id: byEmail.id }, data: { cognitoSub: claims.sub }, include: userInclude });
  }

  // Channel names are unique: add a number if the name is taken.
  const baseName = String(claims.name || email.split("@")[0]).trim().slice(0, 40) || "user";
  let name = baseName;
  while (await exists({ name })) name = `${baseName}${Math.floor(1000 + Math.random() * 9000)}`;
  return prisma.user.create({
    data: { cognitoSub: claims.sub, email, name, img: claims.picture },
    include: userInclude,
  });
};

// @desc  Start signing in (or ?screen=signup): redirect to Cognito's login page
// @route GET /api/auth/login
export const login = (req, res) => {
  const { url, state, nonce, verifier } = authorizeRequest({ signup: req.query.screen === "signup" });
  res.cookie(LOGIN_COOKIE, { state, nonce, verifier }, { ...loginCookieOptions, maxAge: 10 * 60 * 1000 });
  res.redirect(302, url);
};

// @desc  Cognito sends the browser back here with a one-time code
// @route GET /api/auth/callback
export const callback = async (req, res) => {
  const { appUrl } = cognitoConfig();
  const saved = req.cookies[LOGIN_COOKIE];
  res.clearCookie(LOGIN_COOKIE, loginCookieOptions);
  const fail = (reason) => res.redirect(302, `${appUrl}/signin?error=${encodeURIComponent(reason)}`);

  try {
    if (req.query.error) return fail(String(req.query.error)); // e.g. the user cancelled
    if (!saved?.state || !req.query.code || req.query.state !== saved.state) return fail("expired");

    const claims = await exchangeCode(String(req.query.code), saved.verifier, saved.nonce);
    if (!claims.email || String(claims.email_verified) !== "true") return fail("email_not_verified");

    const user = await profileFor(claims);
    await deleteExpiredSessions();
    const token = await createSession(user.id);
    res.cookie(SESSION_COOKIE, token, { ...sessionCookieOptions, maxAge: SESSION_TTL_MS });
    res.redirect(302, `${appUrl}/`);
  } catch (err) {
    log.error("Sign-in callback failed", { err });
    fail("signin_failed");
  }
};

// @desc  Who is signed in (the client calls this on start and after the redirect)
// @route GET /api/auth/me   (session required)
export const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: userInclude });
  if (!user) {
    res.status(401);
    throw new Error("Your account no longer exists");
  }
  res.status(200).json(toUser(user));
});

// @desc  Sign out: ends the session now, and tells the client where to go so
//        Cognito ends its own login too
// @route POST /api/auth/logout
export const logout = asyncHandler(async (req, res) => {
  await deleteSession(req.cookies[SESSION_COOKIE]);
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
  res.status(200).json({ message: "Logged out", logoutUrl: logoutUrl() });
});
