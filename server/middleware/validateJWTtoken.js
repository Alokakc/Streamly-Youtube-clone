import jwt from "jsonwebtoken";

// Any missing, expired or forged token answers 401, so the client knows to log out.
export const validateToken = (req, res, next) => {
  const token = req.cookies.access_token;

  if (!token) {
    res.status(401);
    return next(new Error("You are not authenticated"));
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401);
    next(new Error("Your session has expired, please sign in again"));
  }
};
