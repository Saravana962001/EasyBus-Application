const bookingService = require('../services/booking.service');
const ticketService = require('../services/ticket.service');
const { sendSuccess } = require('../utils/response');

async function create(req, res, next) {
  try {
    const user_id = req.user && req.user.user_role === 'CUSTOMER' ? req.user.user_id : null;
    const { booking, sms_notification } = await bookingService.createBooking({
      ...req.body,
      user_id,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Booking confirmed successfully.',
      data: {
        booking_id: booking.booking_id,
        booking_code: booking.booking_code,
        customer_name: booking.customer_name,
        mobile_no: booking.mobile_no,
        seat_numbers: booking.seat_numbers,
        pickup_point: booking.pickup_point,
        destination: booking.destination,
        travel_date: booking.travel_date,
        pickup_time: booking.pickup_time,
        booking_status: booking.booking_status,
        total_seats: booking.total_seats,
        total_amount: booking.total_amount,
        sms_notification,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const booking = await bookingService.getBookingById(Number(req.params.id));
    bookingService.assertBookingOwnership(booking, req.user, req.query.mobile_no);
    return sendSuccess(res, { message: 'Booking details fetched.', data: { booking } });
  } catch (err) {
    return next(err);
  }
}

async function myBookings(req, res, next) {
  try {
    const bookings = await bookingService.getMyBookings(req.user);
    return sendSuccess(res, { message: 'Customer bookings fetched.', data: { bookings } });
  } catch (err) {
    return next(err);
  }
}

async function downloadTicket(req, res, next) {
  try {
    const booking = await bookingService.getBookingById(Number(req.params.id));
    bookingService.assertBookingOwnership(booking, req.user, req.query.mobile_no);
    return ticketService.streamBookingTicketPdf(res, booking);
  } catch (err) {
    return next(err);
  }
}

async function cancel(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking(Number(req.params.id), {
      user: req.user || null,
      mobile_no: req.body.mobile_no || null,
    });
    return sendSuccess(res, {
      message: 'Booking cancelled and seats released successfully.',
      data: { booking },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  create,
  getById,
  myBookings,
  downloadTicket,
  cancel,
};
