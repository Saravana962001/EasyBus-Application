const { pool, withTransaction } = require('../config/db');
const { AppError } = require('../utils/response');
const { timesOverlap } = require('../utils/dateTime');

async function searchTrips({ pickup_location, destination, travel_date } = {}) {
  const conditions = [`t.trip_status = 'ACTIVE'`, `b.bus_status = 'ACTIVE'`, `r.route_status = 'ACTIVE'`];
  const params = [];

  if (pickup_location) {
    conditions.push('LOWER(r.pickup_location) LIKE ?');
    params.push(`%${pickup_location.trim().toLowerCase()}%`);
  }
  if (destination) {
    conditions.push('LOWER(r.destination) LIKE ?');
    params.push(`%${destination.trim().toLowerCase()}%`);
  }
  if (travel_date) {
    conditions.push('t.travel_date = ?');
    params.push(travel_date.trim());
  }

  const sql = `
    SELECT
      t.trip_id,
      t.bus_id,
      t.route_id,
      b.bus_name,
      b.bus_number,
      b.bus_type,
      r.pickup_location,
      r.destination,
      r.distance,
      r.estimated_duration,
      t.travel_date,
      t.departure_time,
      t.arrival_time,
      t.ticket_price,
      t.trip_status,
      SUM(CASE WHEN ts.seat_status = 'AVAILABLE' THEN 1 ELSE 0 END) AS available_seats,
      SUM(CASE WHEN ts.seat_status = 'BOOKED' THEN 1 ELSE 0 END) AS booked_seats
    FROM tbl_trip_dtls t
    INNER JOIN tbl_bus_dtls b ON b.bus_id = t.bus_id
    INNER JOIN tbl_route_dtls r ON r.route_id = t.route_id
    LEFT JOIN tbl_trip_seats ts ON ts.trip_id = t.trip_id
    WHERE ${conditions.join(' AND ')}
    GROUP BY t.trip_id
    ORDER BY t.travel_date ASC, t.departure_time ASC
  `;

  const [rows] = await pool.execute(sql, params);
  return rows.map((row) => ({
    ...row,
    ticket_price: Number(row.ticket_price),
    available_seats: Number(row.available_seats || 0),
    booked_seats: Number(row.booked_seats || 0),
  }));
}

async function getTripById(tripId) {
  const [rows] = await pool.execute(
    `SELECT
       t.trip_id, t.bus_id, t.route_id,
       b.bus_name, b.bus_number, b.bus_type, b.total_seats,
       r.pickup_location, r.destination, r.distance, r.estimated_duration,
       t.travel_date, t.departure_time, t.arrival_time, t.ticket_price, t.trip_status,
       SUM(CASE WHEN ts.seat_status = 'AVAILABLE' THEN 1 ELSE 0 END) AS available_seats,
       SUM(CASE WHEN ts.seat_status = 'BOOKED' THEN 1 ELSE 0 END) AS booked_seats
     FROM tbl_trip_dtls t
     INNER JOIN tbl_bus_dtls b ON b.bus_id = t.bus_id
     INNER JOIN tbl_route_dtls r ON r.route_id = t.route_id
     LEFT JOIN tbl_trip_seats ts ON ts.trip_id = t.trip_id
     WHERE t.trip_id = ?
     GROUP BY t.trip_id
     LIMIT 1`,
    [tripId]
  );

  if (rows.length === 0) {
    throw new AppError('Trip not found.', 404);
  }
  const row = rows[0];
  return {
    ...row,
    ticket_price: Number(row.ticket_price),
    available_seats: Number(row.available_seats || 0),
    booked_seats: Number(row.booked_seats || 0),
  };
}

async function getTripSeats(tripId) {
  await getTripById(tripId);
  const [seats] = await pool.execute(
    `SELECT seat_no, seat_status
     FROM tbl_trip_seats
     WHERE trip_id = ?
     ORDER BY seat_no ASC`,
    [tripId]
  );

  const available_seats = seats.filter((s) => s.seat_status === 'AVAILABLE').length;
  const booked_seats = seats.filter((s) => s.seat_status === 'BOOKED').length;

  return {
    trip_id: Number(tripId),
    total_seats: seats.length,
    available_seats,
    booked_seats,
    seats,
  };
}

async function assertNoOverlap(conn, { bus_id, travel_date, departure_time, arrival_time, excludeTripId = null }) {
  const params = [bus_id, travel_date];
  let sql = `
    SELECT trip_id, departure_time, arrival_time
    FROM tbl_trip_dtls
    WHERE bus_id = ? AND travel_date = ? AND trip_status = 'ACTIVE'
  `;
  if (excludeTripId) {
    sql += ' AND trip_id <> ?';
    params.push(excludeTripId);
  }
  const [existing] = await conn.execute(sql, params);
  for (const t of existing) {
    if (timesOverlap(departure_time, arrival_time, t.departure_time, t.arrival_time)) {
      throw new AppError(
        `Schedule overlaps with existing active trip #${t.trip_id} (${t.departure_time} - ${t.arrival_time}) on ${travel_date}.`,
        409
      );
    }
  }
}

async function createTrip(payload) {
  const tripId = await withTransaction(async (conn) => {
    const [buses] = await conn.execute(
      `SELECT bus_id, bus_status FROM tbl_bus_dtls WHERE bus_id = ? LIMIT 1`,
      [payload.bus_id]
    );
    if (buses.length === 0 || buses[0].bus_status !== 'ACTIVE') {
      throw new AppError('Selected bus does not exist or is inactive.', 400);
    }

    const [routes] = await conn.execute(
      `SELECT route_id, route_status FROM tbl_route_dtls WHERE route_id = ? LIMIT 1`,
      [payload.route_id]
    );
    if (routes.length === 0 || routes[0].route_status !== 'ACTIVE') {
      throw new AppError('Selected route does not exist or is inactive.', 400);
    }

    await assertNoOverlap(conn, {
      bus_id: payload.bus_id,
      travel_date: payload.travel_date,
      departure_time: payload.departure_time,
      arrival_time: payload.arrival_time,
    });

    const [tripResult] = await conn.execute(
      `INSERT INTO tbl_trip_dtls
         (bus_id, route_id, travel_date, departure_time, arrival_time, ticket_price, trip_status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        payload.bus_id,
        payload.route_id,
        payload.travel_date,
        payload.departure_time,
        payload.arrival_time,
        payload.ticket_price,
        payload.trip_status || 'ACTIVE',
      ]
    );

    const newTripId = tripResult.insertId;

    // Automatically initialize exactly 60 seat rows ('01'..'60') as AVAILABLE
    const values = [];
    const placeholders = [];
    for (let i = 1; i <= 60; i++) {
      placeholders.push('(?, ?, ?, NULL)');
      values.push(newTripId, String(i).padStart(2, '0'), 'AVAILABLE');
    }
    await conn.execute(
      `INSERT INTO tbl_trip_seats (trip_id, seat_no, seat_status, booking_id)
       VALUES ${placeholders.join(', ')}`,
      values
    );

    return newTripId;
  });

  return getTripById(tripId);
}

async function updateTrip(tripId, payload) {
  await withTransaction(async (conn) => {
    const [existing] = await conn.execute(
      'SELECT trip_id FROM tbl_trip_dtls WHERE trip_id = ? LIMIT 1',
      [tripId]
    );
    if (existing.length === 0) {
      throw new AppError('Trip not found.', 404);
    }

    await assertNoOverlap(conn, {
      bus_id: payload.bus_id,
      travel_date: payload.travel_date,
      departure_time: payload.departure_time,
      arrival_time: payload.arrival_time,
      excludeTripId: Number(tripId),
    });

    await conn.execute(
      `UPDATE tbl_trip_dtls
       SET bus_id = ?, route_id = ?, travel_date = ?, departure_time = ?,
           arrival_time = ?, ticket_price = ?, trip_status = ?
       WHERE trip_id = ?`,
      [
        payload.bus_id,
        payload.route_id,
        payload.travel_date,
        payload.departure_time,
        payload.arrival_time,
        payload.ticket_price,
        payload.trip_status,
        tripId,
      ]
    );
  });

  return getTripById(tripId);
}

module.exports = {
  searchTrips,
  getTripById,
  getTripSeats,
  createTrip,
  updateTrip,
};
