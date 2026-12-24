const Joi = require('joi');
const { sendError } = require('../utils/response');

const indianMobile = Joi.string()
  .trim()
  .pattern(/^[6-9][0-9]{9}$/)
  .messages({
    'string.pattern.base': 'Mobile number must be a valid 10-digit Indian number.',
  });

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return sendError(res, {
        statusCode: 400,
        message: error.details[0]?.message || 'Validation failed.',
        error: {
          details: error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message,
          })),
        },
      });
    }
    req[source] = value;
    return next();
  };
}

const registerSchema = Joi.object({
  full_name: Joi.string().trim().min(2).max(100).required(),
  mobile_no: indianMobile.required(),
  email: Joi.string().trim().email().max(150).allow('', null).optional(),
  password: Joi.string().min(6).max(72).required(),
});

const loginSchema = Joi.object({
  mobile_no: indianMobile.required(),
  password: Joi.string().required(),
});

const adminLoginSchema = Joi.object({
  mobile_no: indianMobile.optional(),
  password: Joi.string().required(),
});

const busSchema = Joi.object({
  bus_name: Joi.string().trim().min(2).max(100).required(),
  bus_number: Joi.string().trim().min(4).max(30).required(),
  bus_type: Joi.string()
    .valid('AC Seater', 'AC Multi-Axle', 'Non-AC Seater', 'Executive Coach')
    .default('AC Seater'),
  total_seats: Joi.number().integer().valid(60).default(60).messages({
    'any.only': 'total_seats must be exactly 60.',
  }),
  bus_status: Joi.string().valid('ACTIVE', 'INACTIVE').default('ACTIVE'),
});

const routeSchema = Joi.object({
  pickup_location: Joi.string().trim().min(2).max(100).required(),
  destination: Joi.string().trim().min(2).max(100).required(),
  distance: Joi.number().min(0).max(5000).default(0),
  estimated_duration: Joi.string().trim().min(2).max(30).default('1h 00m'),
  route_status: Joi.string().valid('ACTIVE', 'INACTIVE').default('ACTIVE'),
});

const tripSchema = Joi.object({
  bus_id: Joi.number().integer().positive().required(),
  route_id: Joi.number().integer().positive().required(),
  travel_date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required(),
  departure_time: Joi.string()
    .pattern(/^\d{2}:\d{2}(:\d{2})?$/)
    .required(),
  arrival_time: Joi.string()
    .pattern(/^\d{2}:\d{2}(:\d{2})?$/)
    .required(),
  ticket_price: Joi.number().positive().max(50000).required(),
  trip_status: Joi.string().valid('ACTIVE', 'COMPLETED', 'CANCELLED').default('ACTIVE'),
});

const bookingSchema = Joi.object({
  trip_id: Joi.number().integer().positive().required(),
  customer_name: Joi.string().trim().min(2).max(100).required(),
  mobile_no: indianMobile.required(),
  pickup_point: Joi.string().trim().min(2).max(100).required(),
  seat_numbers: Joi.array()
    .items(Joi.string().trim().pattern(/^(0?[1-9]|[1-5][0-9]|60)$/))
    .min(1)
    .max(Number(process.env.MAX_SEATS_PER_BOOKING) || 8)
    .unique()
    .required(),
});

const cancelBookingSchema = Joi.object({
  mobile_no: indianMobile.optional(),
});

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  adminLoginSchema,
  busSchema,
  routeSchema,
  tripSchema,
  bookingSchema,
  cancelBookingSchema,
};
