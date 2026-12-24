const { sendError } = require('../utils/response');

function requireAdmin(req, res, next) {
  if (!req.user || req.user.user_role !== 'ADMIN') {
    return sendError(res, {
      statusCode: 403,
      message: 'Admin authorization required to access this resource.',
    });
  }
  return next();
}

module.exports = {
  requireAdmin,
};
