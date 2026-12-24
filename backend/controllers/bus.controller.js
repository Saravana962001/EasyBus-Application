const busService = require('../services/bus.service');
const { sendSuccess } = require('../utils/response');

async function listActive(_req, res, next) {
  try {
    const buses = await busService.getActiveBuses();
    return sendSuccess(res, { message: 'Active buses fetched.', data: { buses } });
  } catch (err) {
    return next(err);
  }
}

async function listAll(_req, res, next) {
  try {
    const buses = await busService.getAllBuses();
    return sendSuccess(res, { message: 'All buses fetched.', data: { buses } });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const bus = await busService.getBusById(Number(req.params.id));
    return sendSuccess(res, { message: 'Bus details fetched.', data: { bus } });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const bus = await busService.createBus(req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Bus created successfully.', data: { bus } });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const bus = await busService.updateBus(Number(req.params.id), req.body);
    return sendSuccess(res, { message: 'Bus updated successfully.', data: { bus } });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await busService.deleteOrDeactivateBus(Number(req.params.id));
    const message = result.softDeleted
      ? 'Bus has associated trips and was marked INACTIVE.'
      : 'Bus deleted successfully.';
    return sendSuccess(res, { message, data: result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listActive,
  listAll,
  getById,
  create,
  update,
  remove,
};
