import assert from 'node:assert';
import { isSmtpConfigured, sendPasswordResetOtp, SMTP_CONFIG } from '../server/services/emailService.js';

console.log('Testing SMTP configuration checks...');

// Save current settings
const origDevStream = process.env.EMAIL_DEV_STREAM;
const origHost = process.env.SMTP_HOST;
const origUser = process.env.SMTP_USER;
const origPass = process.env.SMTP_PASS;

try {
  // Test unconfigured mode
  process.env.EMAIL_DEV_STREAM = 'false';
  process.env.SMTP_HOST = 'smtp.college.edu'; // placeholder
  process.env.SMTP_USER = 'no-reply@college.edu'; // placeholder
  process.env.SMTP_PASS = 'placeholder_smtp_password'; // placeholder

  assert.strictEqual(isSmtpConfigured(), false, 'Placeholder settings must evaluate as unconfigured');

  let failedSafe = false;
  try {
    await sendPasswordResetOtp('test@college.edu', 'Test User', '123456');
  } catch (err) {
    failedSafe = true;
    assert.match(err.message, /SMTP email service is not configured/i);
    console.log('✔ Correctly throws safe error when SMTP is unconfigured:', err.message);
  }
  assert.strictEqual(failedSafe, true, 'sendPasswordResetOtp must reject unconfigured SMTP');

  console.log('✔ SMTP unconfigured verification test passed!');
} finally {
  // Restore
  process.env.EMAIL_DEV_STREAM = origDevStream;
  process.env.SMTP_HOST = origHost;
  process.env.SMTP_USER = origUser;
  process.env.SMTP_PASS = origPass;
}
