const { pool, withTransaction } = require('../config/db');
const { AppError } = require('../utils/response');
const { generateBookingCode } = require('../utils/generateBookingId');
const {
  computeReminderDateTime,
  normalizeSeatNo,
  parseIstDateTime,
  toMysqlIstDateTime,
} = require('../utils/dateTime');
const { sendBookingConfirmationSms } = require('./sms.service');

const REMINDER_MINUTES = Number(process.env.PICKUP_REMINDER_MINUTES_BEFORE) || 15;
const CANCELLATION_CUTOFF_MINUTES = Number(process.env.CANCELLATION_CUTOFF_MINUTES) || 60;

async function getBookingById(bookingId, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       bd.booking_id, bd.booking_code, bd.user_id, bd.customer_name, bd.mobile_no,
       bd.trip_id, bd.pickup_point, bd.destination, bd.travel_date, bd.pickup_time,
       bd.total_seats, bd.total_amount, bd.booking_status, bd.payment_status,
       bd.created_dt, bd.modified_dt,
       b.bus_name, b.bus_number, b.bus_type
     FROM tbl_booking_dtls bd
     INNER JOIN tbl_trip_dtls t ON t.trip_id = bd.trip_id
     INNER JOIN tbl_bus_dtls b ON b.bus_id = t.bus_id
     WHERE bd.booking_id = ?
     LIMIT 1`,
    [bookingId]
  );

  if (rows.length === 0) {
    throw new AppError('Booking not found.', 404);
  }

  const [seatRows] = await conn.execute(
    `SELECT seat_no, seat_price
     FROM tbl_booking_seats
     WHERE booking_id = ?
     ORDER BY seat_no ASC`,
    [bookingId]
  );

  const row = rows[0];
  return {
    ...row,
    total_amount: Number(row.total_amount),
    seat_numbers: seatRows.map((s) => s.seat_no),
  };
}

/**
 * Transactional booking with row-level SELECT ... FOR UPDATE seat locking.
 * Prevents duplicate bookings even under simultaneous concurrent requests.
 */
async function createBooking({ trip_id, customer_name, mobile_no, pickup_point, seat_numbers, user_id = null }) {
  const normalizedSeats = Array.from(
    new Set((seat_numbers || []).map(normalizeSeatNo).filter(Boolean))
  ).sort();

  if (normalizedSeats.length === 0) {
    throw new AppError('Please provide at least one valid seat number (01 to 60).', 400);
  }

  const createdBooking = await withTransaction(async (conn) => {
    // 1. Validate trip is active
    const [tripRows] = await conn.execute(
      `SELECT t.trip_id, t.travel_date, t.departure_time, t.ticket_price, t.trip_status,
              r.destination
       FROM tbl_trip_dtls t
       INNER JOIN tbl_route_dtls r ON r.route_id = t.route_id
       WHERE t.trip_id = ?
       LIMIT 1`,
      [trip_id]
    );

    if (tripRows.length === 0 || tripRows[0].trip_status !== 'ACTIVE') {
      throw new AppError('Selected trip is not available for booking.', 404);
    }

    const trip = tripRows[0];

    // 2. Lock requested trip seat rows with SELECT ... FOR UPDATE
    const placeholders = normalizedSeats.map(() => '?').join(', ');
    const [lockedSeats] = await conn.execute(
      `SELECT trip_seat_id, seat_no, seat_status
       FROM tbl_trip_seats
       WHERE trip_id = ? AND seat_no IN (${placeholders})
       FOR UPDATE`,
      [trip_id, ...normalizedSeats]
    );

    if (lockedSeats.length !== normalizedSeats.length) {
      throw new AppError('One or more requested seats do not exist on this trip.', 400);
    }

    const unavailable = lockedSeats
      .filter((s) => s.seat_status !== 'AVAILABLE')
      .map((s) => s.seat_no);

    if (unavailable.length > 0) {
      throw new AppError(
        `Seat(s) ${unavailable.join(', ')} are no longer available. Please choose different seats.`,
        409,
        { unavailable_seats: unavailable }
      );
    }

    // 3. Generate unique booking code & compute authoritative fare from DB
    const bookingCode = generateBookingCode();
    const seatPrice = Number(trip.ticket_price);
    const totalSeats = normalizedSeats.length;
    const totalAmount = Number((seatPrice * totalSeats).toFixed(2));

    // 4. Insert booking master record
    const [bookingRes] = await conn.execute(
      `INSERT INTO tbl_booking_dtls
         (booking_code, user_id, customer_name, mobile_no, trip_id, pickup_point,
          destination, travel_date, pickup_time, total_seats, total_amount,
          booking_status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', 'PAID')`,
      [
        bookingCode,
        user_id,
        customer_name,
        mobile_no,
        trip_id,
        pickup_point,
        trip.destination,
        trip.travel_date,
        trip.departure_time,
        totalSeats,
        totalAmount,
      ]
    );

    const bookingId = bookingRes.insertId;

    // 5. Insert booking seat line items
    const seatValues = [];
    const seatPlaceholders = [];
    for (const seatNo of normalizedSeats) {
      seatPlaceholders.push('(?, ?, ?, ?)');
      seatValues.push(bookingId, trip_id, seatNo, seatPrice);
    }
    await conn.execute(
      `INSERT INTO tbl_booking_seats (booking_id, trip_id, seat_no, seat_price)
       VALUES ${seatPlaceholders.join(', ')}`,
      seatValues
    );

    // 6. Atomically mark trip seats as BOOKED
    await conn.execute(
      `UPDATE tbl_trip_seats
       SET seat_status = 'BOOKED', booking_id = ?
       WHERE trip_id = ? AND seat_no IN (${placeholders})`,
      [bookingId, trip_id, ...normalizedSeats]
    );

    // 7. Create persistent 15-minute pickup reminder queue row (only if reminder is in future)
    const reminderDate = computeReminderDateTime(trip.travel_date, trip.departure_time, REMINDER_MINUTES);
    const reminderMysql = toMysqlIstDateTime(reminderDate);
    if (reminderDate.getTime() > Date.now()) {
      await conn.execute(
        `INSERT INTO tbl_sms_reminder_queue
           (booking_id, reminder_type, scheduled_dt, reminder_status, attempt_count)
         VALUES (?, 'PICKUP_15_MIN', ?, 'PENDING', 0)`,
        [bookingId, reminderMysql]
      );
    }

    return getBookingById(bookingId, conn);
  });

  // 8. Dispatch booking confirmation SMS AFTER commit (never roll back booking on SMS outage)
  const smsResult = await sendBookingConfirmationSms(createdBooking).catch((err) => ({
    sms_status: 'FAILED',
    delivered: false,
    error_message: err.message,
  }));

  return {
    booking: createdBooking,
    sms_notification: smsResult,
  };
}

async function getMyBookings(user) {
  const [rows] = await pool.execute(
    `SELECT
       bd.booking_id, bd.booking_code, bd.customer_name, bd.mobile_no,
       bd.trip_id, bd.pickup_point, bd.destination, bd.travel_date, bd.pickup_time,
       bd.total_seats, bd.total_amount, bd.booking_status, bd.payment_status, bd.created_dt,
       b.bus_name, b.bus_number,
       GROUP_CONCAT(bs.seat_no ORDER BY bs.seat_no ASC SEPARATOR ',') AS seats_csv
     FROM tbl_booking_dtls bd
     INNER JOIN tbl_trip_dtls t ON t.trip_id = bd.trip_id
     INNER JOIN tbl_bus_dtls b ON b.bus_id = t.bus_id
     LEFT JOIN tbl_booking_seats bs ON bs.booking_id = bd.booking_id
     WHERE bd.user_id = ? OR bd.mobile_no = ?
     GROUP BY bd.booking_id
     ORDER BY bd.booking_id DESC`,
    [user.user_id, user.mobile_no]
  );

  return rows.map((r) => ({
    ...r,
    total_amount: Number(r.total_amount),
    seat_numbers: r.seats_csv ? r.seats_csv.split(',') : [],
  }));
}

function assertBookingOwnership(booking, user, mobileConfirm) {
  if (user && user.user_role === 'ADMIN') return;
  if (user && (booking.user_id === user.user_id || booking.mobile_no === user.mobile_no)) return;
  if (mobileConfirm && mobileConfirm === booking.mobile_no) return;
  throw new AppError('You are not authorized to access or modify this booking.', 403);
}

/**
 * Transactional booking cancellation with configurable cutoff policy,
 * seat release, and automatic cancellation of pending pickup reminders.
 */
async function cancelBooking(bookingId, { user = null, mobile_no = null } = {}) {
  return withTransaction(async (conn) => {
    const [locked] = await conn.execute(
      `SELECT booking_id, booking_code, user_id, mobile_no, trip_id,
              travel_date, pickup_time, booking_status
       FROM tbl_booking_dtls
       WHERE booking_id = ?
       FOR UPDATE`,
      [bookingId]
    );

    if (locked.length === 0) {
      throw new AppError('Booking not found.', 404);
    }

    const booking = locked[0];
    assertBookingOwnership(booking, user, mobile_no);

    if (booking.booking_status === 'CANCELLED') {
      throw new AppError('This booking is already cancelled.', 400);
    }

    // Enforce configurable cancellation cutoff for non-admin callers
    if (!user || user.user_role !== 'ADMIN') {
      const departureDate = parseIstDateTime(booking.travel_date, booking.pickup_time);
      const minutesRemaining = (departureDate.getTime() - Date.now()) / 60000;
      if (minutesRemaining < CANCELLATION_CUTOFF_MINUTES) {
        throw new AppError(
          `Cancellation is not allowed within ${CANCELLATION_CUTOFF_MINUTES} minutes of departure.`,
          400
        );
      }
    }

    // Lock associated seat rows before releasing
    const [bookingSeats] = await conn.execute(
      `SELECT seat_no FROM tbl_booking_seats WHERE booking_id = ?`,
      [bookingId]
    );
    const seatNos = bookingSeats.map((s) => s.seat_no);

    if (seatNos.length > 0) {
      const placeholders = seatNos.map(() => '?').join(', ');
      await conn.execute(
        `SELECT trip_seat_id FROM tbl_trip_seats
         WHERE trip_id = ? AND seat_no IN (${placeholders})
         FOR UPDATE`,
        [booking.trip_id, ...seatNos]
      );

      await conn.execute(
        `UPDATE tbl_trip_seats
         SET seat_status = 'AVAILABLE', booking_id = NULL
         WHERE trip_id = ? AND booking_id = ? AND seat_no IN (${placeholders})`,
        [booking.trip_id, bookingId, ...seatNos]
      );
    }

    await conn.execute(
      `UPDATE tbl_booking_dtls
       SET booking_status = 'CANCELLED', payment_status = 'REFUNDED'
       WHERE booking_id = ?`,
      [bookingId]
    );

    await conn.execute(
      `UPDATE tbl_sms_reminder_queue
       SET reminder_status = 'CANCELLED'
       WHERE booking_id = ? AND reminder_status IN ('PENDING', 'FAILED')`,
      [bookingId]
    );

    return getBookingById(bookingId, conn);
  });
}

module.exports = {
  getBookingById,
  createBooking,
  getMyBookings,
  assertBookingOwnership,
  cancelBooking,
};
