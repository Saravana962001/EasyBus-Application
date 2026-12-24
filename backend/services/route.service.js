const { pool } = require('../config/db');
const { AppError } = require('../utils/response');

async function getRoutes(activeOnly = true) {
  const sql = activeOnly
    ? `SELECT route_id, pickup_location, destination, distance, estimated_duration, route_status, created_dt, modified_dt
       FROM tbl_route_dtls WHERE route_status = 'ACTIVE' ORDER BY route_id DESC`
    : `SELECT route_id, pickup_location, destination, distance, estimated_duration, route_status, created_dt, modified_dt
       FROM tbl_route_dtls ORDER BY route_id DESC`;
  const [rows] = await pool.execute(sql);
  return rows;
}

async function getRouteById(routeId) {
  const [rows] = await pool.execute(
    `SELECT route_id, pickup_location, destination, distance, estimated_duration, route_status, created_dt, modified_dt
     FROM tbl_route_dtls WHERE route_id = ? LIMIT 1`,
    [routeId]
  );
  if (rows.length === 0) {
    throw new AppError('Route not found.', 404);
  }
  return rows[0];
}

async function createRoute({ pickup_location, destination, distance = 0, estimated_duration = '1h 00m', route_status = 'ACTIVE' }) {
  if (pickup_location.trim().toLowerCase() === destination.trim().toLowerCase()) {
    throw new AppError('Pickup location and destination must be different.', 400);
  }
  const [result] = await pool.execute(
    `INSERT INTO tbl_route_dtls (pickup_location, destination, distance, estimated_duration, route_status)
     VALUES (?, ?, ?, ?, ?)`,
    [pickup_location, destination, distance, estimated_duration, route_status]
  );
  return getRouteById(result.insertId);
}

async function updateRoute(routeId, payload) {
  await getRouteById(routeId);
  if (payload.pickup_location.trim().toLowerCase() === payload.destination.trim().toLowerCase()) {
    throw new AppError('Pickup location and destination must be different.', 400);
  }
  await pool.execute(
    `UPDATE tbl_route_dtls
     SET pickup_location = ?, destination = ?, distance = ?, estimated_duration = ?, route_status = ?
     WHERE route_id = ?`,
    [
      payload.pickup_location,
      payload.destination,
      payload.distance,
      payload.estimated_duration,
      payload.route_status,
      routeId,
    ]
  );
  return getRouteById(routeId);
}

async function deleteOrDeactivateRoute(routeId) {
  await getRouteById(routeId);
  const [trips] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM tbl_trip_dtls WHERE route_id = ?',
    [routeId]
  );
  if (trips[0].cnt > 0) {
    await pool.execute(
      `UPDATE tbl_route_dtls SET route_status = 'INACTIVE' WHERE route_id = ?`,
      [routeId]
    );
    return { softDeleted: true, route: await getRouteById(routeId) };
  }
  await pool.execute('DELETE FROM tbl_route_dtls WHERE route_id = ?', [routeId]);
  return { softDeleted: false, route_id: Number(routeId) };
}

module.exports = {
  getRoutes,
  getRouteById,
  createRoute,
  updateRoute,
  deleteOrDeactivateRoute,
};
