const { pool } = require('../config/db');
const { AppError } = require('../utils/response');

async function getActiveBuses() {
  const [rows] = await pool.execute(
    `SELECT bus_id, bus_name, bus_number, bus_type, total_seats, bus_status, created_dt, modified_dt
     FROM tbl_bus_dtls
     WHERE bus_status = 'ACTIVE'
     ORDER BY bus_id DESC`
  );
  return rows;
}

async function getAllBuses() {
  const [rows] = await pool.execute(
    `SELECT bus_id, bus_name, bus_number, bus_type, total_seats, bus_status, created_dt, modified_dt
     FROM tbl_bus_dtls
     ORDER BY bus_id DESC`
  );
  return rows;
}

async function getBusById(busId) {
  const [rows] = await pool.execute(
    `SELECT bus_id, bus_name, bus_number, bus_type, total_seats, bus_status, created_dt, modified_dt
     FROM tbl_bus_dtls
     WHERE bus_id = ? LIMIT 1`,
    [busId]
  );
  if (rows.length === 0) {
    throw new AppError('Bus not found.', 404);
  }
  return rows[0];
}

async function createBus({ bus_name, bus_number, bus_type, total_seats = 60, bus_status = 'ACTIVE' }) {
  if (Number(total_seats) !== 60) {
    throw new AppError('Every bus must have exactly 60 seats.', 400);
  }
  const normalizedNumber = String(bus_number).trim().toUpperCase();
  const [result] = await pool.execute(
    `INSERT INTO tbl_bus_dtls (bus_name, bus_number, bus_type, total_seats, bus_status)
     VALUES (?, ?, ?, 60, ?)`,
    [bus_name, normalizedNumber, bus_type, bus_status]
  );
  return getBusById(result.insertId);
}

async function updateBus(busId, payload) {
  await getBusById(busId);
  if (payload.total_seats !== undefined && Number(payload.total_seats) !== 60) {
    throw new AppError('Every bus must have exactly 60 seats.', 400);
  }
  const normalizedNumber = String(payload.bus_number).trim().toUpperCase();
  await pool.execute(
    `UPDATE tbl_bus_dtls
     SET bus_name = ?, bus_number = ?, bus_type = ?, total_seats = 60, bus_status = ?
     WHERE bus_id = ?`,
    [payload.bus_name, normalizedNumber, payload.bus_type, payload.bus_status, busId]
  );
  return getBusById(busId);
}

async function deleteOrDeactivateBus(busId) {
  await getBusById(busId);
  const [trips] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM tbl_trip_dtls WHERE bus_id = ?',
    [busId]
  );
  if (trips[0].cnt > 0) {
    await pool.execute(
      `UPDATE tbl_bus_dtls SET bus_status = 'INACTIVE' WHERE bus_id = ?`,
      [busId]
    );
    return { softDeleted: true, bus: await getBusById(busId) };
  }
  await pool.execute('DELETE FROM tbl_bus_dtls WHERE bus_id = ?', [busId]);
  return { softDeleted: false, bus_id: Number(busId) };
}

module.exports = {
  getActiveBuses,
  getAllBuses,
  getBusById,
  createBus,
  updateBus,
  deleteOrDeactivateBus,
};
