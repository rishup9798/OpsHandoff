import { env } from '../config/env.js';

export const notFound = (req, res) =>
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });

// Express recognises an error handler by its four arguments.
export function errorHandler(err, _req, res, _next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message;

  if (err.name === 'ValidationError' || err.name === 'CastError') status = 400;
  if (err.name === 'VersionError') {
    status = 409;
    message = 'Someone else changed this record. Reload and try again';
  }
  if (err.type === 'entity.parse.failed') message = 'Request body is not valid JSON';
  if (err.code === 11000) {
    status = 409;
    const key = err.keyPattern ?? {};
    message = key.email
      ? 'An account with this email already exists'
      : key.invitedEmail
        ? 'An invitation for this email is already waiting. Revoke it first'
        : key.requestedBy
          ? 'Your join request is awaiting approval'
          : key.userId
            ? 'That person is already a member of this company'
            : key.normalizedName
              ? 'That name is already in use'
              : 'You already have a draft handover. Submit it before creating another';
  }
  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on the server';
  }

  res.status(status).json({
    success: false,
    message,
    ...(err.details && { details: err.details }),
    ...(!env.isProduction && status >= 500 && { stack: err.stack }),
  });
}
