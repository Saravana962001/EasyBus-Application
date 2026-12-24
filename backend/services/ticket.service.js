const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');
const { AppError } = require('../utils/response');

const TICKETS_DIR = path.resolve(__dirname, '..', 'uploads', 'tickets');

function ensureSafeTicketPath(bookingCode) {
  const safeName = `EasyBus-Ticket-${String(bookingCode).replace(/[^A-Za-z0-9_-]/g, '')}.pdf`;
  const resolved = path.resolve(TICKETS_DIR, safeName);
  if (!resolved.startsWith(TICKETS_DIR + path.sep)) {
    throw new AppError('Invalid ticket file path.', 400);
  }
  return resolved;
}

/**
 * Streams a professional PDF boarding slip directly to the Express response.
 * Also optionally saves a copy inside uploads/tickets/ when SAVE_PDF_TICKETS=true.
 */
function streamBookingTicketPdf(res, booking) {
  if (!booking || booking.booking_status !== 'CONFIRMED') {
    throw new AppError('PDF ticket is only available for confirmed bookings.', 400);
  }

  const safeFilename = `EasyBus-Ticket-${String(booking.booking_code).replace(/[^A-Za-z0-9_-]/g, '')}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.pipe(res);

  if (String(process.env.SAVE_PDF_TICKETS || '').toLowerCase() === 'true') {
    fs.mkdirSync(TICKETS_DIR, { recursive: true });
    const filePath = ensureSafeTicketPath(booking.booking_code);
    doc.pipe(fs.createWriteStream(filePath));
  }

  // Header band
  doc.rect(0, 0, doc.page.width, 112).fill('#0B1F3A');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(26).text('EASYBUS', 48, 34);
  doc.font('Helvetica').fontSize(11).fillColor('#BAE6FD').text('Intercity Bus Ticket / Boarding Slip', 48, 66);

  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10)
    .text('BOOKING ID', 360, 34, { align: 'right', width: 187 });
  doc.fontSize(16).text(booking.booking_code, 360, 50, { align: 'right', width: 187 });
  doc.font('Helvetica').fontSize(10).fillColor('#86EFAC')
    .text(`Status: ${booking.booking_status}`, 360, 74, { align: 'right', width: 187 });

  // Route banner
  let y = 140;
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(19)
    .text(`${booking.pickup_point}  ->  ${booking.destination}`, 48, y);
  y += 28;
  doc.fillColor('#475569').font('Helvetica').fontSize(11)
    .text(`${booking.bus_name}  |  ${booking.bus_number}  |  ${booking.bus_type}`, 48, y);

  y += 26;
  doc.moveTo(48, y).lineTo(547, y).strokeColor('#CBD5E1').lineWidth(1).stroke();
  y += 22;

  const drawField = (label, value, x, rowY, width = 220) => {
    doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(label.toUpperCase(), x, rowY, { width });
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text(String(value), x, rowY + 14, { width });
  };

  drawField('Customer Name', booking.customer_name, 48, y);
  drawField('Mobile Number', `+91 ${booking.mobile_no}`, 310, y);
  y += 48;

  drawField('Journey Date', booking.travel_date, 48, y);
  drawField('Pickup Time', booking.pickup_time, 210, y);
  drawField('Booking Date', String(booking.created_dt || '').slice(0, 19), 380, y, 170);
  y += 48;

  drawField('Pickup Location', booking.pickup_point, 48, y);
  drawField('Destination', booking.destination, 310, y);
  y += 48;

  // Seats & Amount summary box
  doc.rect(48, y, 499, 68).fillAndStroke('#F0F9FF', '#BAE6FD');
  doc.fillColor('#0369A1').font('Helvetica-Bold').fontSize(10)
    .text(`SEAT NUMBER(S) (${booking.total_seats})`, 66, y + 14);
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(16)
    .text(booking.seat_numbers.join(', '), 66, y + 32, { width: 260 });
  doc.fillColor('#0369A1').font('Helvetica-Bold').fontSize(10)
    .text('TOTAL AMOUNT', 360, y + 14, { align: 'right', width: 170 });
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(18)
    .text(`INR ${Number(booking.total_amount).toFixed(2)}`, 360, y + 30, { align: 'right', width: 170 });

  y += 96;
  doc.fillColor('#334155').font('Helvetica-Bold').fontSize(11).text('Passenger Instructions', 48, y);
  y += 18;
  doc.font('Helvetica').fontSize(10).fillColor('#475569');
  const lines = [
    '1. Please arrive at your pickup point at least 15 minutes before departure.',
    '2. Carry this digital or printed boarding slip with a valid photo ID.',
    '3. Automatic SMS confirmation and a 15-minute pickup reminder are dispatched for confirmed bookings.',
    `4. Total seats booked: ${booking.total_seats} | Total Amount: INR ${Number(booking.total_amount).toFixed(2)}.`,
  ];
  for (const line of lines) {
    doc.text(line, 48, y, { width: 499 });
    y += 18;
  }

  doc.moveTo(48, 740).lineTo(547, 740).strokeColor('#E2E8F0').stroke();
  doc.fontSize(9).fillColor('#64748B')
    .text('EasyBus Travels Pvt. Ltd.  |  24x7 Support: +91 44 2810 4500  |  support@easybus.com', 48, 752, {
      align: 'center',
      width: 499,
    });

  doc.end();
}

module.exports = {
  streamBookingTicketPdf,
  ensureSafeTicketPath,
};
