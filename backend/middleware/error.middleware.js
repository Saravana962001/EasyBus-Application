const { sendError } = require('../utils/response');

/**
 * Centralized Express error handler.
 * Never exposes SQL queries, stack traces, or internal credentials to clients.
 */
function errorMiddleware(err, _req, res, _next) {
  if (err && err.isOperational) {
    return sendError(res, {
      statusCode: err.statusCode || 400,
      message: err.message,
      error: err.error || {},
    });
  }

  // MySQL well-known error mappings
  if (err && err.code) {
    if (err.code === 'ER_DUP_ENTRY') {
      return sendError(res, {
        statusCode: 409,
        message: 'A record with this unique value already exists.',
      });
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
      return sendError(res, {
        statusCode: 409,
        message: 'Operation conflicts with related records.',
      });
    }
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND' || err.code === 'PROTOCOL_CONNECTION_LOST') {
      console.error('[DB] Database connection failure:', err.code);
      return sendError(res, {
        statusCode: 503,
        message: 'Database service is temporarily unavailable.',
      });
    }
  }

  // Invalid JSON body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Malformed JSON request payload.',
    });
  }

  console.error('[ERROR]', err && err.message ? err.message : err);
  return sendError(res, {
    statusCode: 500,
    message: 'Internal server error. Please try again later.',
  });
}

function notFoundMiddleware(_req, res) {
  return sendError(res, {
    statusCode: 404,
    message: 'Requested API endpoint not found.',
  });
}

module.exports = {
  errorMiddleware,
  notFoundMiddleware,
};
