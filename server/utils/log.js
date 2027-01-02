// Structured logs: one JSON object per line on stdout. On the servers, systemd
// writes stdout to /var/log/streamly/api.log and the CloudWatch agent ships it
// to CloudWatch Logs, where fields can be searched and counted
// (e.g. { $.level = "error" } or { $.status >= 500 }).
//
//   log.info("Connected to DB")
//   log.error("S3 delete failed", { err })   -> message + stack of err
//
// LOG_LEVEL=warn (or error) hides the lower levels; default is info.

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

const write = (level, msg, fields = {}) => {
  if (LEVELS[level] < minLevel) return;
  const { err, ...rest } = fields;
  const entry = { time: new Date().toISOString(), level, msg, ...rest };
  if (err) entry.error = { message: err.message, name: err.name, stack: err.stack };
  process.stdout.write(`${JSON.stringify(entry)}\n`);
};

export const log = {
  debug: (msg, fields) => write("debug", msg, fields),
  info: (msg, fields) => write("info", msg, fields),
  warn: (msg, fields) => write("warn", msg, fields),
  error: (msg, fields) => write("error", msg, fields),
};

// Access log: one line per request once the response is sent. The path is
// logged without its query string (sign-in callbacks carry one-time codes).
// Successful health checks are skipped: the load balancer sends one every few
// seconds and they would bury everything else.
export const requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const path = req.originalUrl.split("?")[0];
    if (path === "/api/health" && res.statusCode === 200) return;
    const status = res.statusCode;
    write(status >= 500 ? "error" : status >= 400 ? "warn" : "info", "request", {
      method: req.method,
      path,
      status,
      ms: Math.round(Number(process.hrtime.bigint() - start) / 1e5) / 10,
    });
  });
  next();
};
