import express from "express";
import { signup, signin, googleAuth, logout } from "../controllers/auth.js";

const router = express.Router();

// Create a user
router.post("/signup", signup);

// Sign in
router.post("/signin", signin);

// Google Auth (expects a Firebase ID token in { idToken })
router.post("/google", googleAuth);

// Log out
router.post("/logout", logout);

export default router;
