const express = require('express');
const bookingController = require('../controllers/booking.controller');
const { optionalAuth } = require('../middleware/auth.middleware');
const {
  validate,
  bookingSchema,
  cancelBookingSchema,
} = require('../middleware/validation.middleware');

const router = express.Router();

router.post('/', optionalAuth, validate(bookingSchema), bookingController.create);
router.get('/:id', optionalAuth, bookingController.getById);
router.get('/:id/ticket', optionalAuth, bookingController.downloadTicket);
router.put('/:id/cancel', optionalAuth, validate(cancelBookingSchema), bookingController.cancel);

module.exports = router;
