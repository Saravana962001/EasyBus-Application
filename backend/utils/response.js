/**
 * Standard API response helpers for EasyBus REST endpoints.
 */
function sendSuccess(res, { statusCode = 200, message = 'Operation completed successfully.', data = {} } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function sendError(res, { statusCode = 500, message = 'Unable to complete the request.', error = {} } = {}) {
  return res.status(statusCode).json({
    success: false,
    message,
    error,
  });
}

class AppError extends Error {
  constructor(message, statusCode = 500, error = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.error = error;
    this.isOperational = true;
  }
}

module.exports = {
  sendSuccess,
  sendError,
  AppError,
};
