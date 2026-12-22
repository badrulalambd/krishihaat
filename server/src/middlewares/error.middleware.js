export default function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    err && Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode <= 599
      ? err.statusCode
      : 500;

  const message =
    statusCode >= 500
      ? "Internal server error"
      : typeof err?.message === "string" && err.message.trim()
        ? err.message
        : "Request failed";

  return res.status(statusCode).json({
    success: false,
    message,
  });
}
