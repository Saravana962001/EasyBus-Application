const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth.routes');
const busRoutes = require('./routes/bus.routes');
const routeRoutes = require('./routes/route.routes');
const tripRoutes = require('./routes/trip.routes');
const bookingRoutes = require('./routes/booking.routes');
const adminRoutes = require('./routes/admin.routes');

const bookingController = require('./controllers/booking.controller');
const { authenticate } = require('./middleware/auth.middleware');
const { errorMiddleware, notFoundMiddleware } = require('./middleware/error.middleware');
const { pool } = require('./config/db');
const { sendSuccess } = require('./utils/response');

const app = express();

// Trust single reverse proxy when deployed behind load balancer/nginx
app.set('trust proxy', 1);

// Security HTTP headers
app.use(helmet());

// Strict CORS origin allowlist (never wildcard on authenticated routes)
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser tools (curl, Postman) that send no Origin header
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Request logging & JSON body parsing
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate limiting on sensitive authentication and booking creation endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
    error: {},
  },
});

const bookingCreateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many booking requests. Please wait a moment and try again.',
    error: {},
  },
});

// Health endpoint (reports live MySQL connectivity without leaking credentials)
app.get('/api/health', async (_req, res) => {
  let dbStatus = 'disconnected';
  try {
    await pool.query('SELECT 1');
    dbStatus = 'connected';
  } catch (_err) {
    dbStatus = 'disconnected';
  }

  return sendSuccess(res, {
    statusCode: dbStatus === 'connected' ? 200 : 503,
    message:
      dbStatus === 'connected'
        ? 'EasyBus API is running and connected to MySQL.'
        : 'EasyBus API is running, waiting for MySQL connection.',
    data: {
      service: 'easybus-backend',
      database: dbStatus,
      sms_mode: process.env.SMS_PROVIDER || 'mock',
      timezone: process.env.TIMEZONE || 'Asia/Kolkata',
    },
  });
});

// Mount API routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/buses', busRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/bookings', (req, res, next) => {
  if (req.method === 'POST') {
    return bookingCreateLimiter(req, res, next);
  }
  return next();
}, bookingRoutes);

// Authenticated customer booking history endpoint
app.get('/api/my-bookings', authenticate, bookingController.myBookings);

// Admin-protected routes
app.use('/api/admin', adminRoutes);

// 404 & centralized error handler
app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
