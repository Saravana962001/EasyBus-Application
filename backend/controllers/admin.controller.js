const { pool } = require('../config/db');
const { sendSuccess } = require('../utils/response');

async function dashboard(_req, res, next) {
  try {
    const [[busStats]] = await pool.execute(
      `SELECT COUNT(*) AS total_buses FROM tbl_bus_dtls WHERE bus_status = 'ACTIVE'`
    );
    const [[tripStats]] = await pool.execute(
      `SELECT COUNT(*) AS total_trips FROM tbl_trip_dtls`
    );
    const [[bookingStats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_bookings,
         COALESCE(SUM(CASE WHEN booking_status = 'CONFIRMED' THEN total_amount ELSE 0 END), 0) AS total_revenue
       FROM tbl_booking_dtls`
    );
    const [[seatStats]] = await pool.execute(
      `SELECT
         COALESCE(SUM(CASE WHEN ts.seat_status = 'AVAILABLE' THEN 1 ELSE 0 END), 0) AS total_available_seats,
         COALESCE(SUM(CASE WHEN ts.seat_status = 'BOOKED' THEN 1 ELSE 0 END), 0) AS total_booked_seats
       FROM tbl_trip_seats ts
       INNER JOIN tbl_trip_dtls t ON t.trip_id = ts.trip_id
       WHERE t.trip_status = 'ACTIVE'`
    );

    const [upcomingTrips] = await pool.execute(
      `SELECT
         t.trip_id, b.bus_name, b.bus_number, r.pickup_location, r.destination,
         t.travel_date, t.departure_time, t.arrival_time, t.ticket_price,
         SUM(CASE WHEN ts.seat_status = 'AVAILABLE' THEN 1 ELSE 0 END) AS available_seats
       FROM tbl_trip_dtls t
       INNER JOIN tbl_bus_dtls b ON b.bus_id = t.bus_id
       INNER JOIN tbl_route_dtls r ON r.route_id = t.route_id
       LEFT JOIN tbl_trip_seats ts ON ts.trip_id = t.trip_id
       WHERE t.trip_status = 'ACTIVE'
       GROUP BY t.trip_id
       ORDER BY t.travel_date ASC, t.departure_time ASC
       LIMIT 6`
    );

    const [recentBookings] = await pool.execute(
      `SELECT
         bd.booking_id, bd.booking_code, bd.customer_name, bd.mobile_no,
         bd.pickup_point, bd.destination, bd.travel_date, bd.pickup_time,
         bd.total_seats, bd.total_amount, bd.booking_status, bd.created_dt
       FROM tbl_booking_dtls bd
       ORDER BY bd.booking_id DESC
       LIMIT 6`
    );

    return sendSuccess(res, {
      message: 'Admin dashboard metrics fetched.',
      data: {
        total_buses: Number(busStats.total_buses),
        total_trips: Number(tripStats.total_trips),
        total_bookings: Number(bookingStats.total_bookings),
        total_available_seats: Number(seatStats.total_available_seats),
        total_booked_seats: Number(seatStats.total_booked_seats),
        total_revenue: Number(bookingStats.total_revenue),
        upcoming_trips: upcomingTrips,
        recent_bookings: recentBookings,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listBookings(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (req.query.booking_code) {
      conditions.push('bd.booking_code LIKE ?');
      params.push(`%${String(req.query.booking_code).trim()}%`);
    }
    if (req.query.mobile_no) {
      conditions.push('bd.mobile_no = ?');
      params.push(String(req.query.mobile_no).trim());
    }
    if (req.query.booking_status && req.query.booking_status !== 'ALL') {
      conditions.push('bd.booking_status = ?');
      params.push(String(req.query.booking_status).trim().toUpperCase());
    }
    if (req.query.travel_date) {
      conditions.push('bd.travel_date = ?');
      params.push(String(req.query.travel_date).trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [[countRow]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM tbl_booking_dtls bd ${whereClause}`,
      params
    );

    const [rows] = await pool.execute(
      `SELECT
         bd.booking_id, bd.booking_code, bd.customer_name, bd.mobile_no,
         bd.trip_id, bd.pickup_point, bd.destination, bd.travel_date, bd.pickup_time,
         bd.total_seats, bd.total_amount, bd.booking_status, bd.payment_status, bd.created_dt,
         GROUP_CONCAT(bs.seat_no ORDER BY bs.seat_no ASC SEPARATOR ',') AS seats_csv
       FROM tbl_booking_dtls bd
       LEFT JOIN tbl_booking_seats bs ON bs.booking_id = bd.booking_id
       ${whereClause}
       GROUP BY bd.booking_id
       ORDER BY bd.booking_id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return sendSuccess(res, {
      message: 'Admin bookings fetched.',
      data: {
        bookings: rows.map((r) => ({
          ...r,
          total_amount: Number(r.total_amount),
          seat_numbers: r.seats_csv ? r.seats_csv.split(',') : [],
        })),
        pagination: {
          page,
          limit,
          total: Number(countRow.total),
          total_pages: Math.ceil(Number(countRow.total) / limit),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listSmsHistory(req, res, next) {
  try {
    const conditions = [];
    const params = [];

    if (req.query.mobile_no) {
      conditions.push('sh.mobile_no = ?');
      params.push(String(req.query.mobile_no).trim());
    }
    if (req.query.booking_code) {
      conditions.push('bd.booking_code LIKE ?');
      params.push(`%${String(req.query.booking_code).trim()}%`);
    }
    if (req.query.sms_type && req.query.sms_type !== 'ALL') {
      conditions.push('sh.sms_type = ?');
      params.push(String(req.query.sms_type).trim().toUpperCase());
    }
    if (req.query.sms_status && req.query.sms_status !== 'ALL') {
      conditions.push('sh.sms_status = ?');
      params.push(String(req.query.sms_status).trim().toUpperCase());
    }
    if (req.query.from_date) {
      conditions.push('DATE(sh.created_dt) >= ?');
      params.push(String(req.query.from_date).trim());
    }
    if (req.query.to_date) {
      conditions.push('DATE(sh.created_dt) <= ?');
      params.push(String(req.query.to_date).trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.execute(
      `SELECT
         sh.sms_id, sh.booking_id, bd.booking_code, sh.mobile_no, sh.sms_type,
         sh.message_content, sh.sms_status, sh.provider_message_id,
         sh.error_message, sh.sent_dt, sh.created_dt
       FROM tbl_sms_history sh
       LEFT JOIN tbl_booking_dtls bd ON bd.booking_id = sh.booking_id
       ${whereClause}
       ORDER BY sh.sms_id DESC
       LIMIT 200`,
      params
    );

    return sendSuccess(res, {
      message: 'SMS history fetched.',
      data: { sms_history: rows },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  dashboard,
  listBookings,
  listSmsHistory,
};
