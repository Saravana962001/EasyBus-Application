const { pool } = require('../config/db');
const { smsConfig, isRealProviderConfigured } = require('../config/sms.config');

function buildConfirmationMessage(booking) {
  return [
    `Dear ${booking.customer_name},`,
    '',
    'Your EasyBus booking is confirmed!',
    '',
    `Booking ID: ${booking.booking_code}`,
    `Seat No: ${booking.seat_numbers.join(', ')}`,
    `Pickup: ${booking.pickup_point}`,
    `Destination: ${booking.destination}`,
    `Travel Date: ${booking.travel_date}`,
    `Pickup Time: ${booking.pickup_time}`,
    '',
    'Thank you for choosing EasyBus!',
  ].join('\n');
}

function buildReminderMessage(booking) {
  return [
    `Dear ${booking.customer_name},`,
    '',
    'Reminder: Your EasyBus bus pickup is scheduled in 15 minutes.',
    '',
    `Pickup Location: ${booking.pickup_point}`,
    `Pickup Time: ${booking.pickup_time}`,
    `Seat No: ${booking.seat_numbers.join(', ')}`,
    `Booking ID: ${booking.booking_code}`,
    '',
    'Please be ready at your pickup point.',
  ].join('\n');
}

/**
 * Dispatches SMS via the configured real HTTP provider adapter (Fast2SMS / MSG91 / custom).
 * In mock mode (when no credentials are configured), logs clearly without claiming real delivery.
 */
async function callSmsProvider({ mobile_no, message_content, templateId }) {
  if (!isRealProviderConfigured()) {
    console.log(
      `[SMS:MOCK] Provider not configured — message logged (NOT delivered to carrier) for +91${mobile_no}:\n${message_content}`
    );
    return {
      delivered: false,
      mockMode: true,
      providerMessageId: null,
      errorMessage: 'Mock mode active: no SMS provider credentials configured.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), smsConfig.timeoutMs);

  try {
    let url = smsConfig.apiUrl;
    let headers = { 'Content-Type': 'application/json' };
    let body = {};

    if (smsConfig.provider === 'fast2sms') {
      url = url || 'https://www.fast2sms.com/dev/bulkV2';
      headers.authorization = smsConfig.apiKey;
      body = {
        route: smsConfig.dltEntityId ? 'dlt' : 'q',
        sender_id: smsConfig.senderId,
        message: templateId || message_content,
        numbers: mobile_no,
      };
    } else if (smsConfig.provider === 'msg91') {
      url = url || 'https://control.msg91.com/api/v5/flow/';
      headers.authkey = smsConfig.apiKey;
      body = {
        template_id: templateId,
        sender: smsConfig.senderId,
        short_url: '0',
        recipients: [{ mobiles: `91${mobile_no}`, message: message_content }],
      };
    } else {
      if (!url) {
        return {
          delivered: false,
          mockMode: false,
          providerMessageId: null,
          errorMessage: 'SMS_API_URL is missing for custom provider.',
        };
      }
      headers.Authorization = `Bearer ${smsConfig.apiKey}`;
      body = {
        sender_id: smsConfig.senderId,
        entity_id: smsConfig.dltEntityId,
        template_id: templateId,
        mobile_no,
        message: message_content,
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let parsed = {};
    try {
      parsed = JSON.parse(rawText);
    } catch (_e) {
      parsed = { raw: rawText.slice(0, 200) };
    }

    if (!res.ok || parsed.return === false || parsed.type === 'error') {
      return {
        delivered: false,
        mockMode: false,
        providerMessageId: null,
        errorMessage: parsed.message || `SMS provider rejected request (HTTP ${res.status}).`,
      };
    }

    const providerMessageId =
      parsed.request_id || parsed.message_id || parsed.id || `PROVIDER-${Date.now()}`;
    return {
      delivered: true,
      mockMode: false,
      providerMessageId: String(providerMessageId).slice(0, 120),
      errorMessage: null,
    };
  } catch (err) {
    return {
      delivered: false,
      mockMode: false,
      providerMessageId: null,
      errorMessage: err.name === 'AbortError' ? 'SMS provider request timed out.' : err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function sendSms({ booking_id, mobile_no, sms_type, message_content, templateId }) {
  const maxAttempts = isRealProviderConfigured() ? smsConfig.maxRetries + 1 : 1;
  let lastResult = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    lastResult = await callSmsProvider({ mobile_no, message_content, templateId });
    if (lastResult.delivered || lastResult.mockMode) {
      break;
    }
  }

  // Never mark mock or rejected SMS attempts as SENT
  const smsStatus = lastResult.delivered
    ? 'SENT'
    : lastResult.mockMode
      ? 'PENDING'
      : 'FAILED';

  const [insertRes] = await pool.execute(
    `INSERT INTO tbl_sms_history
       (booking_id, mobile_no, sms_type, message_content, sms_status, provider_message_id, error_message, sent_dt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      booking_id || null,
      mobile_no,
      sms_type,
      message_content,
      smsStatus,
      lastResult.providerMessageId,
      lastResult.errorMessage ? String(lastResult.errorMessage).slice(0, 255) : null,
      lastResult.delivered ? new Date() : null,
    ]
  );

  return {
    sms_id: insertRes.insertId,
    sms_status: smsStatus,
    delivered: lastResult.delivered,
    mockMode: lastResult.mockMode,
    provider_message_id: lastResult.providerMessageId,
    error_message: lastResult.errorMessage,
  };
}

async function sendBookingConfirmationSms(booking) {
  return sendSms({
    booking_id: booking.booking_id,
    mobile_no: booking.mobile_no,
    sms_type: 'BOOKING_CONFIRMATION',
    message_content: buildConfirmationMessage(booking),
    templateId: smsConfig.confirmTemplateId,
  });
}

async function sendPickupReminderSms(booking) {
  return sendSms({
    booking_id: booking.booking_id,
    mobile_no: booking.mobile_no,
    sms_type: 'PICKUP_REMINDER',
    message_content: buildReminderMessage(booking),
    templateId: smsConfig.reminderTemplateId,
  });
}

module.exports = {
  buildConfirmationMessage,
  buildReminderMessage,
  sendBookingConfirmationSms,
  sendPickupReminderSms,
};
