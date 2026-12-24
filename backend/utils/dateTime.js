const DEFAULT_TZ = process.env.TIMEZONE || 'Asia/Kolkata';

/**
 * Converts a YYYY-MM-DD date and HH:mm(:ss) time (in Asia/Kolkata IST +05:30)
 * into a UTC Date object.
 */
function parseIstDateTime(travelDate, timeStr) {
  const cleanDate = String(travelDate || '').slice(0, 10);
  const cleanTime = String(timeStr || '00:00:00').slice(0, 8);
  const normalizedTime = cleanTime.length === 5 ? `${cleanTime}:00` : cleanTime;
  return new Date(`${cleanDate}T${normalizedTime}+05:30`);
}

/**
 * Formats a Date object as MySQL DATETIME string ('YYYY-MM-DD HH:mm:ss') in IST.
 */
function toMysqlIstDateTime(dateObj) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: DEFAULT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(dateObj);

  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day} ${hour}:${map.minute}:${map.second}`;
}

/**
 * Computes reminder scheduled timestamp N minutes before trip departure.
 */
function computeReminderDateTime(travelDate, departureTime, minutesBefore = 15) {
  const depDate = parseIstDateTime(travelDate, departureTime);
  return new Date(depDate.getTime() - minutesBefore * 60 * 1000);
}

/**
 * Normalizes a seat number string into two-digit padded format '01'..'60'.
 */
function normalizeSeatNo(seatNo) {
  const num = Number(String(seatNo || '').trim());
  if (!Number.isInteger(num) || num < 1 || num > 60) {
    return null;
  }
  return String(num).padStart(2, '0');
}

/**
 * Checks if two time ranges on the same travel date overlap.
 */
function timesOverlap(depA, arrA, depB, arrB) {
  const toMinutes = (t) => {
    const [h, m] = String(t).split(':').map(Number);
    return h * 60 + m;
  };
  let startA = toMinutes(depA);
  let endA = toMinutes(arrA);
  let startB = toMinutes(depB);
  let endB = toMinutes(arrB);
  if (endA <= startA) endA += 1440;
  if (endB <= startB) endB += 1440;
  return startA < endB && startB < endA;
}

module.exports = {
  DEFAULT_TZ,
  parseIstDateTime,
  toMysqlIstDateTime,
  computeReminderDateTime,
  normalizeSeatNo,
  timesOverlap,
};
