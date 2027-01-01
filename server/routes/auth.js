import express from "express";
import { callback, login, logout, me } from "../controllers/auth.js";
import { validateSession } from "../middleware/validateSession.js";

// Sign-in itself happens on Amazon Cognito's pages; these routes connect the
// app to it (see auth/cognito.js).
const router = express.Router();

router.get("/login", login); // ?screen=signup opens the sign-up form
router.get("/callback", callback);
router.get("/me", validateSession, me);
router.post("/logout", logout);

export default router;
