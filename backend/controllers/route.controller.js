const routeService = require('../services/route.service');
const { sendSuccess } = require('../utils/response');

async function listActive(_req, res, next) {
  try {
    const routes = await routeService.getRoutes(true);
    return sendSuccess(res, { message: 'Active routes fetched.', data: { routes } });
  } catch (err) {
    return next(err);
  }
}

async function listAll(_req, res, next) {
  try {
    const routes = await routeService.getRoutes(false);
    return sendSuccess(res, { message: 'All routes fetched.', data: { routes } });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const route = await routeService.createRoute(req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Route created successfully.', data: { route } });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const route = await routeService.updateRoute(Number(req.params.id), req.body);
    return sendSuccess(res, { message: 'Route updated successfully.', data: { route } });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await routeService.deleteOrDeactivateRoute(Number(req.params.id));
    const message = result.softDeleted
      ? 'Route has associated trips and was marked INACTIVE.'
      : 'Route deleted successfully.';
    return sendSuccess(res, { message, data: result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listActive,
  listAll,
  create,
  update,
  remove,
};
