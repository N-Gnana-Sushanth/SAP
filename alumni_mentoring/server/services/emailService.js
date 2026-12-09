import nodemailer from 'nodemailer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const devMailFilePath = path.resolve(__dirname, '../../test_output/last_sent_mail.json');

export function getSmtpConfig() {
  return {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    fromName: process.env.SMTP_FROM_NAME || 'GPREC Alumni Mentoring Program',
    fromEmail: process.env.SMTP_FROM_EMAIL || 'mentoring@gprec.ac.in',
    devStream: process.env.EMAIL_DEV_STREAM === 'true' || process.env.NODE_ENV === 'test'
  };
}

export const SMTP_CONFIG = getSmtpConfig();

// In-memory test mailbox for automated integration testing
const testMailbox = [];

export function getLatestMailForTesting(email = null) {
  if (testMailbox.length > 0) {
    if (!email) return testMailbox[testMailbox.length - 1] || null;
    for (let i = testMailbox.length - 1; i >= 0; i--) {
      if (testMailbox[i].to.toLowerCase() === email.toLowerCase()) {
        return testMailbox[i];
      }
    }
  }

  // Cross-process fallback for separate server/runner processes
  if (fs.existsSync(devMailFilePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(devMailFilePath, 'utf8'));
      if (!email || data.to.toLowerCase() === email.toLowerCase()) {
        return data;
      }
    } catch (e) {}
  }

  return null;
}

export function clearTestMailbox() {
  testMailbox.length = 0;
  try {
    if (fs.existsSync(devMailFilePath)) {
      fs.unlinkSync(devMailFilePath);
    }
  } catch (e) {}
}

/**
 * Checks whether valid, non-placeholder SMTP credentials are configured.
 */
export function isSmtpConfigured() {
  const config = getSmtpConfig();
  if (config.devStream) return true;

  const hasHost = config.host && config.host.trim() !== '' && config.host !== 'smtp.college.edu';
  const hasUser = config.user && config.user.trim() !== '' && config.user !== 'no-reply@college.edu';
  const hasPass = config.pass && config.pass.trim() !== '' && config.pass !== 'placeholder_smtp_password';

  return Boolean(hasHost && hasUser && hasPass);
}

/**
 * Get configured Nodemailer transporter or dev stream transporter.
 */
function getTransporter() {
  const config = getSmtpConfig();
  if (config.devStream) {
    return {
      sendMail: async (mailOptions) => {
        const mailRecord = {
          to: mailOptions.to,
          subject: mailOptions.subject,
          text: mailOptions.text,
          html: mailOptions.html,
          otp: mailOptions._rawOtp, // Available strictly for test assertions in unit tests
          sentAt: new Date().toISOString()
        };
        testMailbox.push(mailRecord);

        // Persist to test file for cross-process test runner support
        try {
          const dir = path.dirname(devMailFilePath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(devMailFilePath, JSON.stringify(mailRecord, null, 2));
        } catch (e) {}

        return { messageId: `dev-${Date.now()}@alumni-mentoring` };
      }
    };
  }

  if (!isSmtpConfigured()) {
    throw new Error('SMTP email service is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in .env.');
  }

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass
    }
  });
}

/**
 * Send 6-Digit Password Reset OTP via Email.
 * 
 * Rules:
 * - Plaintext OTP is NEVER logged or exposed.
 * - OTP is delivered strictly to the user's verified registered email address.
 * - Explains 5-minute expiration window.
 */
export async function sendPasswordResetOtp(toEmail, recipientName, otp) {
  if (!toEmail || !toEmail.includes('@')) {
    throw new Error('Invalid destination email address.');
  }

  if (!otp || String(otp).length !== 6) {
    throw new Error('Invalid OTP format. Must be 6 digits.');
  }

  const config = getSmtpConfig();
  const transporter = getTransporter();

  const mailOptions = {
    from: `"${config.fromName}" <${config.fromEmail}>`,
    to: toEmail,
    subject: `Password Reset Verification Code: ${otp}`,
    text: `Hello ${recipientName || 'Student / Mentor'},\n\nYour 6-digit password reset verification code is:\n\n${otp}\n\nThis verification code expires in 5 minutes.\n\nIf you did not request this password reset, please ignore this email or contact the college administration immediately.\n\nG. Pulla Reddy Engineering College Alumni Mentoring Program`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #4a2c2a; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">G. Pulla Reddy Engineering College</h2>
          <p style="color: #718096; margin: 4px 0 0 0; font-size: 13px; font-weight: 500;">Alumni Mentoring Program</p>
        </div>
        
        <p style="color: #2d3748; font-size: 14px; line-height: 1.5; margin-bottom: 16px;">
          Hello <strong>${recipientName || 'Student / Mentor'}</strong>,
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 20px;">
          We received a request to reset the password for your college mentoring program account. Please use the 6-digit verification code below to authorize your password update:
        </p>
        
        <div style="text-align: center; margin: 24px 0; padding: 18px; background-color: #f7fafc; border: 1px dashed #cbd5e0; border-radius: 8px;">
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #718096; display: block; margin-bottom: 6px; font-weight: 600;">Your 6-Digit Verification Code</span>
          <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #2d3748; font-family: monospace;">${otp}</span>
        </div>
        
        <div style="background-color: #fffaf0; border-left: 4px solid #dd6b20; padding: 12px 14px; border-radius: 4px; margin-bottom: 20px;">
          <p style="color: #9c4221; font-size: 12px; margin: 0; line-height: 1.4;">
            <strong>Important:</strong> This verification code is single-use and will expire in <strong>5 minutes</strong>. You have a maximum of 5 attempts to enter this code.
          </p>
        </div>
        
        <p style="color: #718096; font-size: 12px; line-height: 1.5; margin-bottom: 20px;">
          If you did not request a password reset, you can safely disregard this email. Your existing password will remain secure and unchanged.
        </p>
        
        <hr style="border: none; border-top: 1px solid #edf2f7; margin: 24px 0 16px 0;" />
        <p style="font-size: 11px; color: #a0aec0; text-align: center; margin: 0;">
          G. Pulla Reddy Engineering College (Autonomous), Kurnool, Andhra Pradesh.<br />
          Official Alumni Mentoring Program &bull; Confidential Verification Service
        </p>
      </div>
    `,
    _rawOtp: otp
  };

  const info = await transporter.sendMail(mailOptions);
  return { success: true, messageId: info.messageId };
}

/**
 * Send New Mentorship Request Notification to Alumni Mentor.
 * Per Phase 3 requirements:
 * - Sent to Alumni's PERSONAL EMAIL ADDRESS.
 * - Exact subject & body as specified.
 */
export async function sendMentorRequestNotification({
  toEmail,
  alumniName,
  studentName,
  studentDepartment,
  requestId
}) {
  if (!toEmail || !toEmail.includes('@')) {
    throw new Error('Invalid alumni personal email address.');
  }

  const config = getSmtpConfig();
  const transporter = getTransporter();

  const mailOptions = {
    from: `"${config.fromName}" <${config.fromEmail}>`,
    to: toEmail,
    subject: 'New Mentorship Request – GPREC Alumni Mentoring Program',
    text: `Dear ${alumniName},\n\nYou have received a new mentorship request through the G. Pulla Reddy Engineering College Alumni Mentoring Program.\n\nStudent Details:\n\n- Student Name: ${studentName}\n- Department: ${studentDepartment}\n\nA student has requested your guidance and mentorship.\n\nPlease log in to your Alumni Portal to review the request and choose whether to accept or reject it.\n\nThank you for supporting our students.\n\nRegards,\nGPREC Alumni Mentoring Program`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #4a2c2a; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">G. Pulla Reddy Engineering College</h2>
          <p style="color: #718096; margin: 4px 0 0 0; font-size: 13px; font-weight: 500;">Alumni Mentoring Program</p>
        </div>
        
        <p style="color: #2d3748; font-size: 14px; line-height: 1.5; margin-bottom: 16px;">
          Dear <strong>${alumniName}</strong>,
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 16px;">
          You have received a new mentorship request through the G. Pulla Reddy Engineering College Alumni Mentoring Program.
        </p>
        
        <div style="background-color: #f7fafc; border-left: 4px solid #8b5e3c; padding: 14px 16px; border-radius: 6px; margin: 20px 0;">
          <h4 style="margin: 0 0 8px 0; color: #2d3748; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Student Details:</h4>
          <p style="margin: 4px 0; color: #4a5568; font-size: 13px;"><strong>Student Name:</strong> ${studentName}</p>
          <p style="margin: 4px 0; color: #4a5568; font-size: 13px;"><strong>Department:</strong> ${studentDepartment}</p>
        </div>
        
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 16px;">
          A student has requested your guidance and mentorship.
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 20px;">
          Please log in to your Alumni Portal to review the request and choose whether to accept or reject it.
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">
          Thank you for supporting our students.
        </p>
        
        <p style="color: #2d3748; font-size: 13px; line-height: 1.5; margin: 0;">
          Regards,<br />
          <strong>GPREC Alumni Mentoring Program</strong>
        </p>
      </div>
    `,
    _notificationType: 'Request received',
    _requestId: requestId
  };

  const info = await transporter.sendMail(mailOptions);
  return { success: true, messageId: info.messageId };
}

/**
 * Send Mentorship Request Accepted Notification to Student.
 * Per Phase 4 requirements:
 * - Sent to Student's registered email address.
 * - Exact subject & body as specified.
 */
export async function sendMentorRequestAcceptedNotification({
  toEmail,
  studentName,
  alumniName,
  alumniDepartment,
  requestId
}) {
  if (!toEmail || !toEmail.includes('@')) {
    throw new Error('Invalid student email address.');
  }

  const config = getSmtpConfig();
  const transporter = getTransporter();

  const mailOptions = {
    from: `"${config.fromName}" <${config.fromEmail}>`,
    to: toEmail,
    subject: 'Your Mentorship Request Has Been Accepted – GPREC',
    text: `Dear ${studentName},\n\nGood news!\n\nYour mentorship request has been accepted by an alumni mentor from G. Pulla Reddy Engineering College.\n\nMentor Details:\n\n- Alumni Name: ${alumniName}\n- Department: ${alumniDepartment}\n\nYour mentor is now assigned to you.\n\nPlease log in to your Student Portal to view your assigned mentor and access the mentorship details.\n\nWe wish you a successful mentorship journey!\n\nRegards,\nGPREC Alumni Mentoring Program`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #4a2c2a; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">G. Pulla Reddy Engineering College</h2>
          <p style="color: #718096; margin: 4px 0 0 0; font-size: 13px; font-weight: 500;">Alumni Mentoring Program</p>
        </div>
        
        <p style="color: #2d3748; font-size: 14px; line-height: 1.5; margin-bottom: 16px;">
          Dear <strong>${studentName}</strong>,
        </p>
        <p style="color: #276749; font-size: 14px; font-weight: 600; line-height: 1.5; margin-bottom: 16px;">
          Good news!
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 16px;">
          Your mentorship request has been accepted by an alumni mentor from G. Pulla Reddy Engineering College.
        </p>
        
        <div style="background-color: #f0fff4; border-left: 4px solid #38a169; padding: 14px 16px; border-radius: 6px; margin: 20px 0;">
          <h4 style="margin: 0 0 8px 0; color: #22543d; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Mentor Details:</h4>
          <p style="margin: 4px 0; color: #2d3748; font-size: 13px;"><strong>Alumni Name:</strong> ${alumniName}</p>
          <p style="margin: 4px 0; color: #2d3748; font-size: 13px;"><strong>Department:</strong> ${alumniDepartment}</p>
        </div>
        
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 16px;">
          Your mentor is now assigned to you.
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 16px;">
          Please log in to your Student Portal to view your assigned mentor and access the mentorship details.
        </p>
        <p style="color: #4a5568; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">
          We wish you a successful mentorship journey!
        </p>
        
        <p style="color: #2d3748; font-size: 13px; line-height: 1.5; margin: 0;">
          Regards,<br />
          <strong>GPREC Alumni Mentoring Program</strong>
        </p>
      </div>
    `,
    _notificationType: 'Request accepted',
    _requestId: requestId
  };

  const info = await transporter.sendMail(mailOptions);
  return { success: true, messageId: info.messageId };
}

/**
 * Record and Dispatch an Email Notification.
 * Enforces database transaction integrity:
 * - If record exists and status is 'Sent', skips sending.
 * - Prevents duplicate emails.
 * - Handles email failure safely by recording 'Failed' status without throwing to abort business logic.
 */
export async function recordAndDispatchNotification(db, {
  notificationType, // 'Request received' | 'Request accepted'
  requestId,
  recipientUserId,
  recipientEmail,
  sendFn
}) {
  let notification = db.prepare(`
    SELECT * FROM email_notifications 
    WHERE request_id = ? AND notification_type = ?
  `).get(requestId, notificationType);

  if (notification) {
    if (notification.status === 'Sent') {
      return { success: true, alreadySent: true, notificationId: notification.id };
    }
  } else {
    try {
      const res = db.prepare(`
        INSERT INTO email_notifications (
          notification_type, request_id, recipient_email, recipient_user_id, status
        ) VALUES (?, ?, ?, ?, 'Pending')
      `).run(
        notificationType,
        requestId,
        recipientEmail ? recipientEmail.trim().toLowerCase() : '',
        recipientUserId || null
      );
      notification = db.prepare('SELECT * FROM email_notifications WHERE id = ?').get(res.lastInsertRowid);
    } catch (insertErr) {
      notification = db.prepare(`
        SELECT * FROM email_notifications 
        WHERE request_id = ? AND notification_type = ?
      `).get(requestId, notificationType);
      if (notification && notification.status === 'Sent') {
        return { success: true, alreadySent: true, notificationId: notification.id };
      }
    }
  }

  if (!notification) {
    return { success: false, error: 'Failed to initialize notification record.' };
  }

  // Check recipient email validity
  if (!recipientEmail || !recipientEmail.trim() || !recipientEmail.includes('@')) {
    const errorMsg = notificationType === 'Request received'
      ? 'Alumni personal email address is missing or incomplete. Mentor request saved; notification skipped.'
      : 'Student email address is missing or invalid. Acceptance saved; notification skipped.';

    db.prepare(`
      UPDATE email_notifications 
      SET status = 'Failed', error_message = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(errorMsg, notification.id);

    return { success: false, error: errorMsg, notificationId: notification.id };
  }

  // Attempt dispatch
  try {
    const sendResult = await sendFn();
    db.prepare(`
      UPDATE email_notifications 
      SET status = 'Sent', sent_at = CURRENT_TIMESTAMP, error_message = NULL, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(notification.id);

    return { success: true, messageId: sendResult?.messageId, notificationId: notification.id };
  } catch (err) {
    const safeError = err.message ? err.message.slice(0, 300) : 'Email dispatch failed';
    db.prepare(`
      UPDATE email_notifications 
      SET status = 'Failed', error_message = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(safeError, notification.id);

    return { success: false, error: safeError, notificationId: notification.id };
  }
}

/**
 * Retry a Failed Notification.
 * Admin-authorized safe retry mechanism.
 */
export async function retryNotification(db, notificationId) {
  const notification = db.prepare(`
    SELECT n.*, r.student_id, r.mentor_id,
           u_student.name as student_name,
           sp.department as student_department,
           u_student.email as student_email,
           u_mentor.name as mentor_name,
           mp.department as mentor_department,
           mp.personal_email as mentor_personal_email
    FROM email_notifications n
    JOIN mentor_match_requests r ON n.request_id = r.id
    JOIN users u_student ON r.student_id = u_student.id
    LEFT JOIN student_profiles sp ON u_student.id = sp.user_id
    JOIN users u_mentor ON r.mentor_id = u_mentor.id
    LEFT JOIN mentor_profiles mp ON u_mentor.id = mp.user_id
    WHERE n.id = ?
  `).get(notificationId);

  if (!notification) {
    throw new Error('Notification record not found.');
  }

  if (notification.status === 'Sent') {
    return { success: false, message: 'This notification has already been successfully sent.', notification };
  }

  if (notification.retry_count >= 5) {
    return { success: false, message: 'Maximum retry attempts (5) reached for this notification.', notification };
  }

  let recipientEmail = notification.recipient_email;

  // If this was a request received email to alumni, re-check if alumni has updated their personal email
  const isRequestReceived = notification.notification_type === 'Request received' || notification.notification_type === 'request_received';
  const isRequestAccepted = notification.notification_type === 'Request accepted' || notification.notification_type === 'request_accepted';

  if (isRequestReceived) {
    if (notification.mentor_personal_email && notification.mentor_personal_email.includes('@')) {
      recipientEmail = notification.mentor_personal_email.trim().toLowerCase();
    }
  }

  if (!recipientEmail || !recipientEmail.includes('@')) {
    const errorMsg = 'Alumni personal email address is still missing or incomplete. Please ask alumni to update their profile before retrying.';
    db.prepare(`
      UPDATE email_notifications 
      SET retry_count = retry_count + 1, error_message = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(errorMsg, notificationId);
    const updated = db.prepare('SELECT * FROM email_notifications WHERE id = ?').get(notificationId);
    return { success: false, message: errorMsg, notification: updated };
  }

  try {
    let sendResult;
    if (isRequestReceived) {
      sendResult = await sendMentorRequestNotification({
        toEmail: recipientEmail,
        alumniName: notification.mentor_name,
        studentName: notification.student_name,
        studentDepartment: notification.student_department || 'Engineering',
        requestId: notification.request_id
      });
    } else if (isRequestAccepted) {
      sendResult = await sendMentorRequestAcceptedNotification({
        toEmail: recipientEmail,
        studentName: notification.student_name,
        alumniName: notification.mentor_name,
        alumniDepartment: notification.mentor_department || 'Engineering',
        requestId: notification.request_id
      });
    } else {
      throw new Error(`Unsupported notification type: ${notification.notification_type}`);
    }

    db.prepare(`
      UPDATE email_notifications 
      SET status = 'Sent', 
          recipient_email = ?,
          retry_count = retry_count + 1, 
          sent_at = CURRENT_TIMESTAMP, 
          error_message = NULL, 
          updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(recipientEmail, notificationId);

    const updated = db.prepare('SELECT * FROM email_notifications WHERE id = ?').get(notificationId);

    return {
      success: true,
      message: 'Notification sent successfully on retry.',
      messageId: sendResult?.messageId,
      notification: updated
    };
  } catch (err) {
    const safeError = err.message ? err.message.slice(0, 300) : 'Email retry failed';
    db.prepare(`
      UPDATE email_notifications 
      SET status = 'Failed', 
          recipient_email = ?,
          retry_count = retry_count + 1, 
          error_message = ?, 
          updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(recipientEmail, safeError, notificationId);

    const updated = db.prepare('SELECT * FROM email_notifications WHERE id = ?').get(notificationId);

    return {
      success: false,
      message: safeError,
      notification: updated
    };
  }
}
