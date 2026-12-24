const tripService = require('../services/trip.service');
const { sendSuccess } = require('../utils/response');

async function search(req, res, next) {
  try {
    const trips = await tripService.searchTrips({
      pickup_location: req.query.pickup_location || req.query.pickup,
      destination: req.query.destination,
      travel_date: req.query.travel_date || req.query.date,
    });
    return sendSuccess(res, {
      message: 'Trips fetched successfully.',
      data: { trips },
    });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const trip = await tripService.getTripById(Number(req.params.id));
    return sendSuccess(res, { message: 'Trip details fetched.', data: { trip } });
  } catch (err) {
    return next(err);
  }
}

async function getSeats(req, res, next) {
  try {
    const data = await tripService.getTripSeats(Number(req.params.id));
    return sendSuccess(res, { message: '60-seat availability fetched.', data });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const trip = await tripService.createTrip(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Trip created with 60 available seats.',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const trip = await tripService.updateTrip(Number(req.params.id), req.body);
    return sendSuccess(res, { message: 'Trip updated successfully.', data: { trip } });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  search,
  getById,
  getSeats,
  create,
  update,
};
