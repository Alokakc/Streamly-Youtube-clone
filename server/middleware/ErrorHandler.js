import { constants } from "../constants.js";

const TITLES = {
  [constants.VALIDATION_ERROR]: "Validation Failed",
  [constants.UNAUTHORIZED]: "Unauthorized",
  [constants.FORBIDDEN]: "Forbidden",
  [constants.NOT_FOUND]: "Not Found",
  [constants.SERVER_ERROR]: "Server Error",
};

const errorHandler = (err, req, res, next) => {
  // Our controllers set res.status(...) before throwing; Express's own errors
  // (e.g. malformed JSON -> 400, body too large -> 413) carry err.status instead.
  let statusCode =
    res.statusCode >= 400 ? res.statusCode : err.status || err.statusCode || constants.SERVER_ERROR;
  let message = err.message || "An unexpected error occurred";

  // Malformed MongoDB id in the URL, e.g. /api/videos/find/abc
  if (err.name === "CastError") {
    statusCode = constants.NOT_FOUND;
    message = "Resource not found";
  }
  // Unique index violation, e.g. a username that is already taken
  if (err.code === 11000) {
    statusCode = constants.VALIDATION_ERROR;
    const field = Object.keys(err.keyValue || {})[0] || "value";
    message = `That ${field} is already taken`;
  }
  if (err.name === "ValidationError") {
    statusCode = constants.VALIDATION_ERROR;
  }

  if (statusCode === constants.SERVER_ERROR) {
    console.error(err);
    // Don't leak internals of unexpected failures to clients in production.
    if (process.env.NODE_ENV === "production") message = "Something went wrong";
  }

  const body = { title: TITLES[statusCode] || "Error", message };
  // Stack traces only while developing.
  if (process.env.NODE_ENV !== "production") body.stackTrace = err.stack;

  res.status(statusCode).json(body);
};

export default errorHandler;
