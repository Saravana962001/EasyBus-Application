const cron = require('node-cron');
const { pool, withTransaction } = require('../config/db');
const smsService = require('../services/sms.service');

const MAX_ATTEMPTS = 3;
let scheduledTask = null;
let isRunning = false;

/**
 * Atomically claims due PENDING pickup reminders from tbl_sms_reminder_queue,
 * verifies each booking is still CONFIRMED, dispatches SMS via sms.service.js,
 * and marks SENT only when the SMS provider confirms real delivery.
 */
async function processDuePickupReminders() {
  if (isRunning) return { skipped: true };
  isRunning = true;

  let processed = 0;
  let sent = 0;
  let failed = 0;
  let cancelled = 0;

  try {
    // 1. Short transaction to atomically claim due rows (no duplicate sends across ticks/workers)
    const claimed = await withTransaction(async (conn) => {
      const [dueRows] = await conn.execute(
        `SELECT
           r.reminder_id,
           r.booking_id,
           r.attempt_count,
           bd.booking_code,
           bd.customer_name,
           bd.mobile_no,
           bd.pickup_point,
           bd.destination,
           bd.travel_date,
           bd.pickup_time,
           bd.booking_status
         FROM tbl_sms_reminder_queue r
         INNER JOIN tbl_booking_dtls bd ON bd.booking_id = r.booking_id
         WHERE r.reminder_status = 'PENDING'
           AND r.scheduled_dt <= NOW()
           AND r.attempt_count < ?
         ORDER BY r.scheduled_dt ASC
         LIMIT 20
         FOR UPDATE`,
        [MAX_ATTEMPTS]
      );

      if (dueRows.length === 0) return [];

      const activeClaims = [];
      for (const row of dueRows) {
        if (row.booking_status !== 'CONFIRMED') {
          await conn.execute(
            `UPDATE tbl_sms_reminder_queue
                SET reminder_status = 'CANCELLED', last_attempt_dt = NOW()
              WHERE reminder_id = ?`,
            [row.reminder_id]
          );
          cancelled++;
          continue;
        }

        await conn.execute(
          `UPDATE tbl_sms_reminder_queue
              SET reminder_status = 'PROCESSING',
                  attempt_count = attempt_count + 1,
                  last_attempt_dt = NOW()
            WHERE reminder_id = ? AND reminder_status = 'PENDING'`,
          [row.reminder_id]
        );
        activeClaims.push({
          ...row,
          attempt_count: Number(row.attempt_count) + 1,
        });
      }
      return activeClaims;
    });

    // 2. Dispatch SMS outside the DB lock
    for (const item of claimed) {
      processed++;
      try {
        const [seatRows] = await pool.execute(
          `SELECT seat_no FROM tbl_booking_seats WHERE booking_id = ? ORDER BY seat_no ASC`,
          [item.booking_id]
        );
        const seat_numbers = seatRows.map((s) => s.seat_no);

        const smsResult = await smsService.sendPickupReminderSms({
          booking_id: item.booking_id,
          booking_code: item.booking_code,
          customer_name: item.customer_name,
          mobile_no: item.mobile_no,
          pickup_point: item.pickup_point,
          pickup_time: String(item.pickup_time).slice(0, 5),
          seat_numbers,
        });

        if (smsResult.delivered) {
          await pool.execute(
            `UPDATE tbl_sms_reminder_queue SET reminder_status = 'SENT' WHERE reminder_id = ?`,
            [item.reminder_id]
          );
          sent++;
        } else {
          // Never mark mock or rejected SMS as SENT.
          // Retry up to MAX_ATTEMPTS; once exhausted, mark FAILED so it won't loop forever.
          const nextStatus = item.attempt_count >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING';
          await pool.execute(
            `UPDATE tbl_sms_reminder_queue SET reminder_status = ? WHERE reminder_id = ?`,
            [nextStatus, item.reminder_id]
          );
          failed++;
        }
      } catch (err) {
        console.error(
          `[REMINDER] Failed processing reminder_id=${item.reminder_id}:`,
          err.message
        );
        const nextStatus = item.attempt_count >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING';
        await pool.execute(
          `UPDATE tbl_sms_reminder_queue SET reminder_status = ? WHERE reminder_id = ?`,
          [nextStatus, item.reminder_id]
        );
        failed++;
      }
    }

    if (processed > 0 || cancelled > 0) {
      console.log(
        `[REMINDER] Tick complete — processed=${processed}, sent=${sent}, not_delivered=${failed}, cancelled=${cancelled}`
      );
    }

    return { processed, sent, failed, cancelled };
  } catch (err) {
    console.error('[REMINDER] Scheduler error:', err.code || err.message);
    return { error: err.message };
  } finally {
    isRunning = false;
  }
}

function startPickupReminderJob() {
  if (scheduledTask) return scheduledTask;
  const timezone = process.env.TIMEZONE || 'Asia/Kolkata';

  scheduledTask = cron.schedule(
    '* * * * *',
    () => {
      processDuePickupReminders();
    },
    {
      scheduled: true,
      timezone,
    }
  );

  console.log(`[REMINDER] Pickup reminder cron job started (every minute, timezone=${timezone}).`);
  return scheduledTask;
}

function stopPickupReminderJob() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  processDuePickupReminders,
  startPickupReminderJob,
  stopPickupReminderJob,
};
