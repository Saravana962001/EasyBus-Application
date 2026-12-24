require('dotenv').config();

const app = require('./app');
const { pool, testConnection } = require('./config/db');
const { startPickupReminderJob, stopPickupReminderJob } = require('./jobs/pickupReminder.job');

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, async () => {
  console.log(`[SERVER] EasyBus API listening on http://localhost:${PORT}`);
  console.log(`[SERVER] Health check: http://localhost:${PORT}/api/health`);

  try {
    await testConnection();
    console.log(
      `[DB] Connected to MySQL database "${process.env.DB_NAME || 'easybus_db'}" at ${
        process.env.DB_HOST || '127.0.0.1'
      }:${process.env.DB_PORT || 3306}`
    );
    startPickupReminderJob();
  } catch (err) {
    console.error(
      `[DB] MySQL connection failed (${err.code || err.message}). Configure your Fastero/MySQL credentials in backend/.env and import backend/database/easybus.sql.`
    );
  }
});

async function shutdown(signal) {
  console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);
  stopPickupReminderJob();
  server.close(async () => {
    try {
      await pool.end();
    } catch (_err) {
      // ignore close errors during shutdown
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
