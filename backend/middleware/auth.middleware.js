const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/response');

// Read JWT signing key from environment; generate ephemeral random fallback if unset in dev
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  console.warn(
    '[AUTH] JWT_SECRET not set in .env — using an ephemeral random secret (tokens reset on restart).'
  );
}

function signAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  });
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function authenticate(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return sendError(res, {
      statusCode: 401,
      message: 'Authentication token required. Please sign in.',
    });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (_err) {
    return sendError(res, {
      statusCode: 401,
      message: 'Invalid or expired authentication token.',
    });
  }
}

function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch (_err) {
      req.user = null;
    }
  }
  return next();
}

module.exports = {
  signAccessToken,
  authenticate,
  optionalAuth,
};
