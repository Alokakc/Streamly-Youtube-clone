import bcrypt from "bcrypt";
import asyncHandler from "express-async-handler";
import { prisma } from "../db/client.js";
import { toUser, userInclude } from "../db/serialize.js";
import { setAuthCookie, cookieOptions } from "../utils/helpers.js";
import { verifyFirebaseIdToken } from "../utils/verifyFirebaseToken.js";

const exists = async (where) => (await prisma.user.count({ where })) > 0;

// @desc Register user
// @route POST /api/auth/signup
// @access public
export const signup = asyncHandler(async (req, res) => {
  const name = req.body.name?.trim();
  const email = req.body.email?.trim().toLowerCase();
  const { password } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("All fields are mandatory!");
  }
  if (password.length < 6) {
    res.status(400);
    throw new Error("Password must be at least 6 characters");
  }

  // Friendly messages for the common case; the unique constraints still
  // decide if two sign-ups race (the error handler turns that into a 400).
  if (await exists({ email })) {
    res.status(400);
    throw new Error("An account with this email already exists");
  }
  if (await exists({ name })) {
    res.status(400);
    throw new Error("That username is already taken");
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword },
    include: userInclude,
  });

  res.status(201).json(toUser(user));
});

// @desc Login user
// @route POST /api/auth/signin
// @access public
export const signin = asyncHandler(async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const { password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error("All fields are mandatory!");
  }

  // The only query that loads the password hash.
  const user = await prisma.user.findUnique({
    where: { email },
    omit: { password: false },
    include: userInclude,
  });

  // Same answer for "no such user", "wrong password" and "Google-only account",
  // so the endpoint can't be used to find out which emails are registered.
  const isPasswordCorrect = user?.password && (await bcrypt.compare(password, user.password));
  if (!isPasswordCorrect) {
    res.status(401);
    throw new Error("Wrong email or password");
  }

  setAuthCookie(res, user);
  res.status(200).json(toUser(user));
});

// @desc Sign in / sign up with Google (Firebase)
// @route POST /api/auth/google
// @access public
export const googleAuth = asyncHandler(async (req, res) => {
  let payload;
  try {
    payload = await verifyFirebaseIdToken(req.body.idToken);
  } catch (err) {
    res.status(401);
    throw new Error("Google sign-in could not be verified");
  }

  if (!payload.email || !payload.email_verified) {
    res.status(401);
    throw new Error("Your Google account email is not verified");
  }

  const email = payload.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email }, include: userInclude });

  if (!user) {
    // Usernames are unique, so add a suffix if the Google display name is taken.
    const baseName = (payload.name || email.split("@")[0]).trim();
    let name = baseName;
    while (await exists({ name })) {
      name = `${baseName}${Math.floor(1000 + Math.random() * 9000)}`;
    }
    user = await prisma.user.create({
      data: { name, email, img: payload.picture, fromGoogle: true },
      include: userInclude,
    });
  }

  setAuthCookie(res, user);
  res.status(200).json(toUser(user));
});

// @desc Log out (clears the auth cookie)
// @route POST /api/auth/logout
// @access public
export const logout = (req, res) => {
  res.clearCookie("access_token", cookieOptions);
  res.status(200).json({ message: "Logged out successfully" });
};
