const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { signAccessToken } = require('../middleware/auth.middleware');
const { AppError } = require('../utils/response');

const SALT_ROUNDS = 12;

function sanitizeUser(row) {
  return {
    user_id: row.user_id,
    full_name: row.full_name,
    mobile_no: row.mobile_no,
    email: row.email,
    user_role: row.user_role,
    user_status: row.user_status,
  };
}

async function registerCustomer({ full_name, mobile_no, email, password }) {
  const cleanEmail = email ? email.trim().toLowerCase() : null;

  const [existingMobile] = await pool.execute(
    'SELECT user_id FROM tbl_users WHERE mobile_no = ? LIMIT 1',
    [mobile_no]
  );
  if (existingMobile.length > 0) {
    throw new AppError('An account with this mobile number already exists.', 409);
  }

  if (cleanEmail) {
    const [existingEmail] = await pool.execute(
      'SELECT user_id FROM tbl_users WHERE email = ? LIMIT 1',
      [cleanEmail]
    );
    if (existingEmail.length > 0) {
      throw new AppError('An account with this email address already exists.', 409);
    }
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [result] = await pool.execute(
    `INSERT INTO tbl_users (full_name, mobile_no, email, password_hash, user_role, user_status)
     VALUES (?, ?, ?, ?, 'CUSTOMER', 'ACTIVE')`,
    [full_name, mobile_no, cleanEmail, passwordHash]
  );

  const user = {
    user_id: result.insertId,
    full_name,
    mobile_no,
    email: cleanEmail,
    user_role: 'CUSTOMER',
    user_status: 'ACTIVE',
  };

  const token = signAccessToken({
    user_id: user.user_id,
    mobile_no: user.mobile_no,
    user_role: user.user_role,
    full_name: user.full_name,
  });

  return { token, user };
}

async function loginCustomer({ mobile_no, password }) {
  const [rows] = await pool.execute(
    `SELECT user_id, full_name, mobile_no, email, password_hash, user_role, user_status
     FROM tbl_users
     WHERE mobile_no = ? AND user_role = 'CUSTOMER'
     LIMIT 1`,
    [mobile_no]
  );

  if (rows.length === 0) {
    throw new AppError('Invalid mobile number or password.', 401);
  }

  const userRow = rows[0];
  if (userRow.user_status !== 'ACTIVE') {
    throw new AppError('Your account is not active. Please contact support.', 403);
  }

  const passwordMatch = await bcrypt.compare(password, userRow.password_hash).catch(() => false);
  if (!passwordMatch) {
    throw new AppError('Invalid mobile number or password.', 401);
  }

  const user = sanitizeUser(userRow);
  const token = signAccessToken({
    user_id: user.user_id,
    mobile_no: user.mobile_no,
    user_role: user.user_role,
    full_name: user.full_name,
  });

  return { token, user };
}

async function loginAdmin({ mobile_no, password }) {
  // Priority 1: ADMIN_PASSCODE from environment (timing-safe comparison)
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0 && !mobile_no) {
    const expected = Buffer.from(envPasscode, 'utf8');
    const provided = Buffer.from(String(password), 'utf8');
    const match =
      expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
    if (!match) {
      throw new AppError('Incorrect admin password.', 401);
    }
    const adminUser = {
      user_id: 0,
      full_name: 'EasyBus Administrator',
      mobile_no: '',
      email: 'admin@easybus.example',
      user_role: 'ADMIN',
      user_status: 'ACTIVE',
    };
    const token = signAccessToken({
      user_id: adminUser.user_id,
      mobile_no: adminUser.mobile_no,
      user_role: adminUser.user_role,
      full_name: adminUser.full_name,
    });
    return { token, user: adminUser };
  }

  // Priority 2: ADMIN account stored in MySQL tbl_users
  const query = mobile_no
    ? `SELECT user_id, full_name, mobile_no, email, password_hash, user_role, user_status
       FROM tbl_users WHERE mobile_no = ? AND user_role = 'ADMIN' LIMIT 1`
    : `SELECT user_id, full_name, mobile_no, email, password_hash, user_role, user_status
       FROM tbl_users WHERE user_role = 'ADMIN' AND user_status = 'ACTIVE' ORDER BY user_id ASC LIMIT 1`;

  const params = mobile_no ? [mobile_no] : [];
  const [rows] = await pool.execute(query, params);
  if (rows.length === 0) {
    throw new AppError('Admin account not configured or invalid credentials.', 401);
  }

  const adminRow = rows[0];
  if (adminRow.user_status !== 'ACTIVE') {
    throw new AppError('Admin account is inactive.', 403);
  }

  const passwordMatch = await bcrypt.compare(password, adminRow.password_hash).catch(() => false);
  if (!passwordMatch) {
    throw new AppError('Incorrect admin password.', 401);
  }

  const user = sanitizeUser(adminRow);
  const token = signAccessToken({
    user_id: user.user_id,
    mobile_no: user.mobile_no,
    user_role: user.user_role,
    full_name: user.full_name,
  });

  return { token, user };
}

module.exports = {
  registerCustomer,
  loginCustomer,
  loginAdmin,
};
