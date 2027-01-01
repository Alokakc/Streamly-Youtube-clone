import { SESSION_COOKIE, sessionUserId } from "../db/sessions.js";

// Protected routes: a valid session cookie, or 401 (the client then shows "Sign in").
export const validateSession = async (req, res, next) => {
  try {
    const userId = await sessionUserId(req.cookies[SESSION_COOKIE]);
    if (!userId) {
      res.status(401);
      return next(new Error("You are not signed in, or your session has expired"));
    }
    req.user = { id: userId };
    next();
  } catch (err) {
    next(err);
  }
};
