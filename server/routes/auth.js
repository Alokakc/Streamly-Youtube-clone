import express from "express";
import { signup, signin, googleAuth } from "../controllers/auth.js";

const router = express.Router();

//Create a user
router.post("/signup", signup);

//Sign in
router.post("/signin", signin);

//Google Auth
router.post("/google", googleAuth);

router.post("/logout", (req, res) => {
  res.clearCookie("access_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // set true in production
    sameSite: "strict",
  });
  return res.status(200).json({ message: "Logged out successfully" });
});




export default router; 