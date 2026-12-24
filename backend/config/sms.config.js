const smsConfig = {
  provider: String(process.env.SMS_PROVIDER || 'mock').toLowerCase(),
  apiUrl: process.env.SMS_API_URL || '',
  apiKey: process.env.SMS_API_KEY || '',
  senderId: process.env.SMS_SENDER_ID || 'EASYBS',
  dltEntityId: process.env.SMS_DLT_ENTITY_ID || '',
  confirmTemplateId: process.env.SMS_DLT_CONFIRM_TEMPLATE_ID || '',
  reminderTemplateId: process.env.SMS_DLT_REMINDER_TEMPLATE_ID || '',
  timeoutMs: Number(process.env.SMS_TIMEOUT_MS) || 8000,
  maxRetries: Number(process.env.SMS_MAX_RETRIES) || 2,
};

function isRealProviderConfigured() {
  return smsConfig.provider !== 'mock' && Boolean(smsConfig.apiKey);
}

module.exports = {
  smsConfig,
  isRealProviderConfigured,
};
