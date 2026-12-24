const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/response');

async function register(req, res, next) {
  try {
    const data = await authService.registerCustomer(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account registered successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const data = await authService.loginCustomer(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminLogin(req, res, next) {
  try {
    const data = await authService.loginAdmin(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Admin signed in successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return sendSuccess(res, {
    message: 'Current user fetched successfully.',
    data: { user: req.user },
  });
}

module.exports = {
  register,
  login,
  adminLogin,
  me,
};
