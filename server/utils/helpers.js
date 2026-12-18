import jwt from "jsonwebtoken";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24h, same for every login method

export const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
};

// Signs a JWT for the user and sets it as the httpOnly access_token cookie.
export const setAuthCookie = (res, user) => {
  const accessToken = jwt.sign(
    { user: { name: user.name, email: user.email, id: user._id.toString() } },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: TOKEN_TTL_MS / 1000 }
  );
  res.cookie("access_token", accessToken, { ...cookieOptions, maxAge: TOKEN_TTL_MS });
};

// Fields of a user that anyone may see.
export const PUBLIC_USER_FIELDS = "name img subscribers";

// "Music, music ,  Gaming," -> ["music", "gaming"]
export const normalizeTags = (tags) => {
  const list = Array.isArray(tags) ? tags : String(tags || "").split(",");
  return [...new Set(list.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
};

// Makes user input safe to use inside a RegExp.
export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Keeps an uploaded file name safe to use inside an S3 key.
export const sanitizeFileName = (name) =>
  String(name || "file").replace(/[^\w.-]/g, "_").slice(-100);
