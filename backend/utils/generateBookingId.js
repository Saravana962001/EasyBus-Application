const crypto = require('crypto');

/**
 * Generates a unique booking code in format EBYYYYMMDDXXXXXX.
 * Example: EB20261224A3F9B1
 */
function generateBookingCode(date = new Date()) {
  const ist = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const compactDate = ist.replace(/-/g, '');
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EB${compactDate}${randomSuffix}`;
}

module.exports = {
  generateBookingCode,
};
