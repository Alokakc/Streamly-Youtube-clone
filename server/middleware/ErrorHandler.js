import { constants } from "../constants.js";
import { Prisma } from "../db/client.js";
import { log } from "../utils/log.js";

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

  // Database errors (Prisma error codes)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      // Unique constraint, e.g. a username that is already taken. The
      // constraint is named <table>_<column>_key, e.g. users_name_key.
      statusCode = constants.VALIDATION_ERROR;
      const index = err.meta?.driverAdapterError?.cause?.constraint?.index ?? "";
      const field = /^[a-z]+_(.+)_key$/.exec(index)?.[1] ?? "value";
      message = `That ${field} is already taken`;
    } else if (err.code === "P2025" || err.code === "P2003") {
      // Record to update/delete not found, or a reference to one that no longer exists
      statusCode = constants.NOT_FOUND;
      message = "Resource not found";
    }
  }

  if (statusCode === constants.SERVER_ERROR) {
    log.error("Unhandled error", { err, method: req.method, path: req.originalUrl.split("?")[0] });
    // Don't leak internals of unexpected failures to clients in production.
    if (process.env.NODE_ENV === "production") message = "Something went wrong";
  }

  const body = { title: TITLES[statusCode] || "Error", message };
  // Stack traces only while developing.
  if (process.env.NODE_ENV !== "production") body.stackTrace = err.stack;

  res.status(statusCode).json(body);
};

export default errorHandler;
