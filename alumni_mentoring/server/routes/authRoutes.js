import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

import { db, logAudit, createNotification, getSetting, getFacultyPermissions, setFacultyPermissions } from '../db.js';
import { hashPassword, comparePassword, generateToken, authenticateToken } from '../auth.js';
import { isSmtpConfigured, sendPasswordResetOtp } from '../services/emailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Avatar upload setup
const uploadsDir = path.join(__dirname, '../uploads/avatars');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 } // 3MB limit
});

/**
 * Validate college email domain against dynamic system setting.
 */
function isOfficialCollegeEmail(email) {
  if (!email || !email.includes('@')) return false;
  const domain = email.split('@')[1].toLowerCase().trim();
  const configuredDomains = getSetting('college_email_domains', 'gprec.ac.in,college.edu')
    .split(',')
    .map(d => d.trim().toLowerCase())
    .filter(Boolean);

  return configuredDomains.includes(domain);
}

// Helper to get detailed profile based on user role
export function getUserWithProfile(userId) {
  const user = db.prepare('SELECT id, name, email, role, status, avatar, is_email_verified, created_at FROM users WHERE id = ?').get(userId);
  if (!user) return null;

  let profile = null;
  if (user.role === 'student') {
    profile = db.prepare(`
      SELECT sp.*, 
             ma.id as assignment_id, 
             ma.assigned_at,
             m.id as mentor_user_id,
             m.name as mentor_name,
             m.email as mentor_email,
             mp.company as mentor_company,
             mp.job_role as mentor_job_role,
             mp.department as mentor_department,
             mp.areas_of_expertise as mentor_expertise,
             mp.meeting_link as mentor_meeting_link,
             mp.availability_schedule as mentor_availability
      FROM student_profiles sp
      LEFT JOIN mentor_assignments ma ON sp.user_id = ma.student_id AND ma.status = 'active'
      LEFT JOIN users m ON ma.mentor_id = m.id
      LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
      WHERE sp.user_id = ?
    `).get(userId);
  } else if (user.role === 'mentor') {
    profile = db.prepare(`
      SELECT mp.*,
             (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = mp.user_id AND status = 'active') as active_mentees_count
      FROM mentor_profiles mp
      WHERE mp.user_id = ?
    `).get(userId);
  } else if (user.role === 'faculty') {
    const facProfile = db.prepare(`
      SELECT fp.*
      FROM faculty_profiles fp
      WHERE fp.user_id = ?
    `).get(userId);
    const permissions = getFacultyPermissions(userId);
    profile = facProfile ? { ...facProfile, permissions } : { permissions };
  }

  return { ...user, profile };
}

// 1. Unified Login
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Please provide both email and password.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const isMatch = comparePassword(password, user.password_hash);
  if (!isMatch) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended. Please contact the administrator.' });
  }

  const token = generateToken(user);
  const fullUser = getUserWithProfile(user.id);

  res.json({
    message: 'Login successful',
    token,
    user: fullUser
  });
});

// 2. Student Registration
router.post('/register/student', (req, res) => {
  const {
    name, email, personal_email, student_id, department, academic_year, section,
    phone, career_interests, skills_to_develop, mentoring_goals,
    preferred_language, preferred_meeting_mode, password, confirm_password,
    guidelines_accepted
  } = req.body;

  if (!name || !email || !student_id || !department || !academic_year || !password) {
    return res.status(400).json({ error: 'Please fill in all mandatory fields.' });
  }

  // Official College Email Domain Check (Mandatory rule for students)
  if (!isOfficialCollegeEmail(email)) {
    const allowed = getSetting('college_email_domains', 'gprec.ac.in,college.edu');
    return res.status(400).json({
      error: `Student registration is restricted to official college email domains: ${allowed}. Please use your college email.`
    });
  }

  // Validate personal email (mandatory requirement)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!personal_email || !emailRegex.test(personal_email.trim())) {
    return res.status(400).json({ error: 'Please provide a valid personal email address.' });
  }

  // Validate phone number (mandatory requirement)
  const cleanedPhone = phone ? String(phone).replace(/[\s\-\(\)\+]/g, '') : '';
  if (!phone || cleanedPhone.length < 10) {
    return res.status(400).json({ error: 'Please provide a valid contact phone number with at least 10 digits.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  if (password !== confirm_password) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  // Duplicate email check
  const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
  if (existingEmail) {
    return res.status(409).json({ error: 'An account with this college email address already exists.' });
  }

  // Duplicate Student ID check
  const existingStudentId = db.prepare('SELECT id FROM student_profiles WHERE LOWER(student_id) = LOWER(?)').get(student_id.trim());
  if (existingStudentId) {
    return res.status(409).json({ error: 'A student profile with this Student ID is already registered.' });
  }

  const assignedSection = (section && String(section).trim()) ? String(section).trim().toUpperCase() : 'A';

  try {
    db.exec('BEGIN TRANSACTION;');

    const hashedPassword = hashPassword(password);
    const userResult = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, status, is_email_verified)
      VALUES (?, ?, ?, 'student', 'pending', 1)
    `).run(name.trim(), email.trim().toLowerCase(), hashedPassword);

    const newUserId = userResult.lastInsertRowid;

    db.prepare(`
      INSERT INTO student_profiles (
        user_id, student_id, department, academic_year, section, phone, personal_email,
        career_interests, skills_to_develop, mentoring_goals,
        preferred_language, preferred_meeting_mode, guidelines_accepted, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
    `).run(
      newUserId,
      student_id.trim(),
      department,
      academic_year,
      assignedSection,
      phone ? phone.trim() : null,
      personal_email ? personal_email.trim().toLowerCase() : null,
      career_interests ? career_interests.trim() : 'Engineering Career & Guidance',
      skills_to_develop ? skills_to_develop.trim() : '',
      mentoring_goals ? mentoring_goals.trim() : '',
      preferred_language || 'English',
      preferred_meeting_mode || 'Hybrid',
      guidelines_accepted ? 1 : 0
    );

    // Initial student verification audit entry
    db.prepare(`
      INSERT INTO student_verification_history (student_id, previous_status, new_status, reviewed_by, notes)
      VALUES (?, NULL, 'Pending', NULL, 'Student registered; awaiting faculty verification')
    `).run(newUserId);

    db.exec('COMMIT;');

    logAudit(newUserId, 'STUDENT_REGISTRATION', 'user', newUserId, `New student registered: ${name} (${student_id}), Department: ${department}, Section: ${assignedSection}. Status: Pending Verification.`, department);

    createNotification(newUserId, 'Registration Submitted', 'Your student account has been created and is pending verification by your departmental faculty coordinator. Once verified, you will be able to connect with alumni mentors.');

    const fullUser = getUserWithProfile(newUserId);
    const token = generateToken(fullUser);

    res.status(201).json({
      message: 'Student registration completed successfully! Your account is queued for faculty verification.',
      token,
      user: fullUser
    });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Student registration error:', err);
    res.status(500).json({ error: 'Failed to complete registration. Please try again.' });
  }
});

// 3. Alumni/Mentor Registration
router.post('/register/mentor', (req, res) => {
  const {
    name, email, personal_email, professional_email, phone, graduation_year, department, company, job_role,
    industry, years_of_experience, employment_status, linkedin_url, areas_of_expertise, preferred_mentoring_topics,
    preferred_student_department, preferred_student_year, preferred_meeting_mode,
    availability_schedule, meeting_link, bio, password, confirm_password, guidelines_accepted
  } = req.body;

  // Personal email is required (primary destination for mentor request notifications)
  const effectivePersonalEmail = (personal_email || email || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!name || !graduation_year || !department || !password) {
    return res.status(400).json({ error: 'Please fill in all mandatory profile fields (Name, Email, Graduation Year, Department, Password).' });
  }

  if (!effectivePersonalEmail) {
    return res.status(400).json({ error: 'Personal email address is mandatory for alumni mentors. Notifications will be sent here.' });
  }

  if (!emailRegex.test(effectivePersonalEmail)) {
    return res.status(400).json({ error: 'Please provide a valid personal email format.' });
  }

  // Optional professional email format validation
  if (professional_email && professional_email.trim() && !emailRegex.test(professional_email.trim())) {
    return res.status(400).json({ error: 'Please provide a valid professional email format.' });
  }

  // Validate phone number (mandatory requirement)
  const cleanedPhone = phone ? String(phone).replace(/[\s\-\(\)\+]/g, '') : '';
  if (!phone || cleanedPhone.length < 10) {
    return res.status(400).json({ error: 'Please provide a valid contact phone number with at least 10 digits.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  if (password !== confirm_password) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const primaryLoginEmail = (email && email.trim()) ? email.trim().toLowerCase() : effectivePersonalEmail;

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(primaryLoginEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email address already exists.' });
  }

  const defaultCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);

  // Professional details are optional during registration and can be managed in My Profile
  const finalCompany = (company && company.trim()) ? company.trim() : 'Not Specified';
  const finalJobRole = (job_role && job_role.trim()) ? job_role.trim() : 'Alumnus';
  const finalIndustry = (industry && industry.trim()) ? industry.trim() : 'General';
  const finalYearsExp = years_of_experience ? (parseInt(years_of_experience, 10) || 1) : 1;
  const finalEmploymentStatus = (employment_status && employment_status.trim()) ? employment_status.trim() : 'Employed Full-time';
  const finalLinkedin = (linkedin_url && linkedin_url.trim()) ? linkedin_url.trim() : null;

  try {
    db.exec('BEGIN TRANSACTION;');

    const hashedPassword = hashPassword(password);
    const userResult = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, status, is_email_verified)
      VALUES (?, ?, ?, 'mentor', 'pending', 1)
    `).run(name.trim(), primaryLoginEmail, hashedPassword);

    const newUserId = userResult.lastInsertRowid;
    const alumniId = `ALM-${graduation_year}-${String(newUserId).padStart(3, '0')}`;

    db.prepare(`
      INSERT INTO mentor_profiles (
        user_id, alumni_id, graduation_year, department, company, job_role,
        industry, years_of_experience, employment_status, linkedin_url,
        areas_of_expertise, preferred_mentoring_topics,
        preferred_student_department, preferred_student_year, phone, personal_email, professional_email,
        preferred_meeting_mode, max_mentees, availability_schedule, meeting_link,
        bio, approval_status, guidelines_accepted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(
      newUserId,
      alumniId,
      parseInt(graduation_year, 10),
      department,
      finalCompany,
      finalJobRole,
      finalIndustry,
      finalYearsExp,
      finalEmploymentStatus,
      finalLinkedin,
      areas_of_expertise ? areas_of_expertise.trim() : '',
      preferred_mentoring_topics ? preferred_mentoring_topics.trim() : '',
      preferred_student_department || department,
      preferred_student_year || 'Any',
      phone ? phone.trim() : null,
      effectivePersonalEmail,
      (professional_email && professional_email.trim()) ? professional_email.trim().toLowerCase() : null,
      preferred_meeting_mode || 'Hybrid',
      defaultCapacity,
      availability_schedule ? availability_schedule.trim() : 'Weekends',
      meeting_link ? meeting_link.trim() : null,
      bio ? bio.trim() : 'College Alumnus Mentor',
      guidelines_accepted ? 1 : 0
    );

    db.exec('COMMIT;');

    logAudit(newUserId, 'MENTOR_APPLICATION_SUBMITTED', 'user', newUserId, `New alumni mentor application: ${name} (${finalCompany}), Department: ${department}. Status: Pending Verification.`, department);

    createNotification(newUserId, 'Application Under Review', 'Thank you for registering as an alumni mentor! The college administration or faculty coordinator will verify your credentials shortly.');

    const fullUser = getUserWithProfile(newUserId);
    const token = generateToken(fullUser);

    res.status(201).json({
      message: 'Mentor application submitted successfully. Your profile is queued for official verification.',
      token,
      user: fullUser
    });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Mentor registration error:', err);
    res.status(500).json({ error: 'Failed to submit mentor registration. Please try again.' });
  }
});

// 4. Faculty Registration
router.post('/register/faculty', (req, res) => {
  const {
    name, email, personal_email, employee_id, department, designation,
    phone, password, confirm_password
  } = req.body;

  if (!name || !email || !department || !designation || !password) {
    return res.status(400).json({ error: 'Please provide name, official email, department, designation, and password.' });
  }

  // Validate phone number
  const cleanedPhone = phone ? String(phone).replace(/[\s\-\(\)\+]/g, '') : '';
  if (!phone || cleanedPhone.length < 10) {
    return res.status(400).json({ error: 'Please provide a valid contact phone number with at least 10 digits.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  if (password !== confirm_password) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
  if (existing) {
    return res.status(409).json({ error: 'An account with this email address already exists.' });
  }

  try {
    db.exec('BEGIN TRANSACTION;');

    const hashedPassword = hashPassword(password);
    const userResult = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, status, is_email_verified)
      VALUES (?, ?, ?, 'faculty', 'active', 1)
    `).run(name.trim(), email.trim().toLowerCase(), hashedPassword);

    const newUserId = userResult.lastInsertRowid;

    db.prepare(`
      INSERT INTO faculty_profiles (
        user_id, employee_id, department, designation, phone, personal_email, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, 'approved')
    `).run(
      newUserId,
      employee_id ? employee_id.trim() : `FAC-${newUserId}`,
      department,
      designation.trim(),
      phone ? phone.trim() : null,
      personal_email ? personal_email.trim().toLowerCase() : null
    );

    // Default regular faculty permissions
    const defaultPerms = ['view_department_records', 'track_verification_status', 'report_record_errors'];
    const insertPerm = db.prepare(`
      INSERT INTO faculty_permissions (faculty_user_id, permission_key)
      VALUES (?, ?)
    `);
    for (const p of defaultPerms) {
      insertPerm.run(newUserId, p);
    }

    db.exec('COMMIT;');

    logAudit(newUserId, 'FACULTY_REGISTERED', 'faculty', newUserId, `Faculty member registered: ${name} (${designation}), Dept: ${department}.`, department);

    const fullUser = getUserWithProfile(newUserId);
    const token = generateToken(fullUser, department);

    res.status(201).json({
      message: 'Faculty registration completed successfully!',
      token,
      user: fullUser
    });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Faculty registration error:', err);
    res.status(500).json({ error: 'Failed to complete faculty registration.' });
  }
});

// Helper to mask email address for safe client feedback
function maskEmail(email) {
  if (!email || !email.includes('@')) return email;
  const [user, domain] = email.split('@');
  if (user.length <= 2) return `${user[0]}*@${domain}`;
  return `${user[0]}${'*'.repeat(Math.max(1, user.length - 2))}${user[user.length - 1]}@${domain}`;
}

// 5. Forgot Password — Generate & Email Cryptographically Secure 6-Digit OTP
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Please enter your registered email address.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(email).trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address format.' });
  }

  const cleanEmail = email.trim().toLowerCase();

  // Rate Limiting & Cooldown: Check if an OTP was requested for this email in the last 60 seconds
  const recentOtp = db.prepare(`
    SELECT created_at 
    FROM password_reset_otps 
    WHERE LOWER(email) = LOWER(?) AND is_consumed = 0
    ORDER BY id DESC 
    LIMIT 1
  `).get(cleanEmail);

  if (recentOtp) {
    const elapsedMs = Date.now() - new Date(recentOtp.created_at).getTime();
    if (elapsedMs < 60 * 1000) {
      const waitSeconds = Math.ceil((60 * 1000 - elapsedMs) / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSeconds} second(s) before requesting another verification code.`
      });
    }
  }

  // Request frequency limit: Max 5 requests per hour
  const hourlyCount = db.prepare(`
    SELECT COUNT(*) as count 
    FROM password_reset_otps 
    WHERE LOWER(email) = LOWER(?) AND created_at >= datetime('now', '-1 hour')
  `).get(cleanEmail).count;

  if (hourlyCount >= 5) {
    return res.status(429).json({
      error: 'Too many verification code requests for this address. Please wait an hour before requesting again.'
    });
  }

  // Verify SMTP capability before issuing codes
  if (!isSmtpConfigured()) {
    return res.status(503).json({
      error: 'Email delivery service is currently not configured on this server (SMTP settings missing). Please configure SMTP in .env or contact the college administrator.'
    });
  }

  const genericResponse = {
    message: 'If an account is associated with this email address, a 6-digit verification code has been sent. The code expires in 5 minutes.',
    maskedEmail: maskEmail(cleanEmail)
  };

  const user = db.prepare('SELECT id, name, email FROM users WHERE LOWER(email) = LOWER(?)').get(cleanEmail);
  if (!user) {
    return res.json(genericResponse);
  }

  try {
    // Generate cryptographically secure random 6-digit OTP (100000 - 999999)
    const rawOtp = String(crypto.randomInt(100000, 1000000));

    // Salt and hash the OTP for secure storage (Plaintext OTP is NEVER stored in database)
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = crypto.createHash('sha256').update(`${rawOtp}:${user.id}:${salt}`).digest('hex') + ':' + salt;

    // Invalidate any previous outstanding OTPs for this user
    db.prepare('UPDATE password_reset_otps SET is_consumed = 1 WHERE user_id = ? AND is_consumed = 0').run(user.id);

    // 5-minute expiration
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const insertResult = db.prepare(`
      INSERT INTO password_reset_otps (
        user_id, email, otp_hash, attempts_count, max_attempts, is_verified, expires_at
      ) VALUES (?, ?, ?, 0, 5, 0, ?)
    `).run(user.id, user.email.toLowerCase(), otpHash, expiresAt);

    // Dispatch email via Nodemailer
    try {
      await sendPasswordResetOtp(user.email, user.name, rawOtp);
    } catch (mailErr) {
      // Invalidate the record if sending failed
      db.prepare('UPDATE password_reset_otps SET is_consumed = 1 WHERE id = ?').run(insertResult.lastInsertRowid);
      console.error('Failed to send OTP email:', mailErr.message);
      return res.status(503).json({
        error: 'Unable to deliver the verification code email at this time. Please check SMTP configuration or contact administrator.'
      });
    }

    logAudit(user.id, 'PASSWORD_RESET_OTP_DISPATCHED', 'user', user.id, `6-digit password reset verification code sent to ${user.email}.`);

    res.json(genericResponse);
  } catch (err) {
    console.error('Password reset OTP generation error:', err);
    res.status(500).json({ error: 'Failed to process verification code request. Please try again.' });
  }
});

// Alias for resending OTP
router.post('/resend-otp', (req, res) => {
  return router.handle({ ...req, url: '/forgot-password', method: 'POST' }, res);
});

// 6. Verify 6-Digit OTP — Authorize Password Reset
router.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ error: 'Please provide both your registered email and the 6-digit verification code.' });
  }

  const cleanOtp = String(otp).trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return res.status(400).json({ error: 'Verification code must be exactly 6 digits.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();

  // Find latest active OTP record for this email
  const record = db.prepare(`
    SELECT * 
    FROM password_reset_otps 
    WHERE LOWER(email) = LOWER(?) AND is_consumed = 0 AND is_verified = 0
    ORDER BY id DESC 
    LIMIT 1
  `).get(cleanEmail);

  if (!record) {
    return res.status(400).json({
      error: 'No active verification code found for this email. Please request a new code.'
    });
  }

  // Check 5-minute expiry
  if (new Date(record.expires_at) < new Date()) {
    db.prepare('UPDATE password_reset_otps SET is_consumed = 1 WHERE id = ?').run(record.id);
    return res.status(400).json({
      error: 'This verification code has expired (valid for 5 minutes). Please request a fresh code.'
    });
  }

  // Check attempt limit (5 attempts max)
  if (record.attempts_count >= record.max_attempts) {
    db.prepare('UPDATE password_reset_otps SET is_consumed = 1 WHERE id = ?').run(record.id);
    return res.status(400).json({
      error: 'Maximum verification attempts exceeded. This code has been invalidated. Please request a new code.'
    });
  }

  // Securely verify OTP hash
  const parts = record.otp_hash.split(':');
  if (parts.length !== 2) {
    db.prepare('UPDATE password_reset_otps SET is_consumed = 1 WHERE id = ?').run(record.id);
    return res.status(500).json({ error: 'Verification code record is corrupted. Please request a new code.' });
  }

  const [expectedHash, salt] = parts;
  const computedHash = crypto.createHash('sha256').update(`${cleanOtp}:${record.user_id}:${salt}`).digest('hex');

  const isMatch = crypto.timingSafeEqual(
    Buffer.from(computedHash, 'utf8'),
    Buffer.from(expectedHash, 'utf8')
  );

  if (!isMatch) {
    const newAttempts = record.attempts_count + 1;
    const remaining = record.max_attempts - newAttempts;

    if (remaining <= 0) {
      db.prepare('UPDATE password_reset_otps SET attempts_count = ?, is_consumed = 1 WHERE id = ?').run(newAttempts, record.id);
      return res.status(400).json({
        error: 'Incorrect verification code. Maximum attempts exceeded. Code has been invalidated. Please request a new code.'
      });
    }

    db.prepare('UPDATE password_reset_otps SET attempts_count = ? WHERE id = ?').run(newAttempts, record.id);
    return res.status(400).json({
      error: `Incorrect verification code. ${remaining} attempt(s) remaining.`
    });
  }

  // Verification succeeded: Issue single-use password reset authorization token (10 min expiry)
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
  const tokenExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(`
    UPDATE password_reset_otps 
    SET is_verified = 1, 
        verified_at = CURRENT_TIMESTAMP, 
        reset_token_hash = ?, 
        reset_token_expires_at = ? 
    WHERE id = ?
  `).run(resetTokenHash, tokenExpiresAt, record.id);

  logAudit(record.user_id, 'PASSWORD_RESET_OTP_VERIFIED', 'user', record.user_id, '6-digit OTP verified successfully. Reset authorization issued.');

  res.json({
    message: 'Verification code confirmed. You may now enter your new password.',
    resetToken
  });
});

// 7. Reset Password — Verify Reset Token & Update User Password Hash
router.post('/reset-password', (req, res) => {
  const { token, new_password, confirm_password } = req.body;

  if (!token || !new_password) {
    return res.status(400).json({ error: 'Reset authorization token and new password are required.' });
  }

  if (new_password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  if (confirm_password && new_password !== confirm_password) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');

  // Verify against password_reset_otps
  const record = db.prepare(`
    SELECT * 
    FROM password_reset_otps 
    WHERE reset_token_hash = ? AND is_verified = 1 AND is_consumed = 0
  `).get(tokenHash);

  if (!record) {
    return res.status(400).json({
      error: 'Invalid, expired, or already used reset authorization. Please complete OTP verification again.'
    });
  }

  if (new Date(record.reset_token_expires_at) < new Date()) {
    db.prepare('UPDATE password_reset_otps SET is_consumed = 1 WHERE id = ?').run(record.id);
    return res.status(400).json({
      error: 'Password reset authorization has expired. Please verify a new OTP.'
    });
  }

  // Hash new password using bcrypt
  const newHash = hashPassword(new_password);

  // Update users table
  db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newHash, record.user_id);

  // Invalidate this OTP and ALL outstanding reset challenges for this user
  db.prepare('UPDATE password_reset_otps SET is_consumed = 1, consumed_at = CURRENT_TIMESTAMP WHERE user_id = ?').run(record.user_id);
  db.prepare("UPDATE auth_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND type = 'password_reset'").run(record.user_id);

  logAudit(record.user_id, 'PASSWORD_RESET_COMPLETED', 'user', record.user_id, 'Password successfully updated via 6-digit email OTP verification.');

  createNotification(
    record.user_id,
    'Password Changed Successfully',
    'Your account password was updated via email OTP verification. If you did not make this change, contact college administration immediately.',
    'warning'
  );

  res.json({
    message: 'Your password has been reset successfully. You can now log in with your new password.'
  });
});

// 7. Email Verification
router.post('/verify-email', (req, res) => {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ error: 'Verification token is required.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const record = db.prepare(`
    SELECT at.*, u.id as user_id, u.email
    FROM auth_tokens at
    JOIN users u ON at.user_id = u.id
    WHERE at.token_hash = ? AND at.type = 'email_verification'
  `).get(tokenHash);

  if (!record || record.used_at || new Date(record.expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired email verification link.' });
  }

  db.prepare('UPDATE users SET is_email_verified = 1 WHERE id = ?').run(record.user_id);
  db.prepare('UPDATE auth_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?').run(record.id);

  logAudit(record.user_id, 'EMAIL_VERIFIED', 'user', record.user_id, `Email address ${record.email} successfully verified.`);

  res.json({ message: 'Email address verified successfully!' });
});

// 8. Resend Email Verification
router.post('/resend-verification', (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Please specify your account email address.' });
  }

  const user = db.prepare('SELECT id, email, is_email_verified FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
  if (!user || user.is_email_verified) {
    return res.json({ message: 'If an unverified account exists, verification instructions have been generated.' });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO auth_tokens (user_id, token_hash, type, expires_at)
    VALUES (?, ?, 'email_verification', ?)
  `).run(user.id, tokenHash, expiresAt);

  res.json({
    message: 'Verification instructions generated.',
    devVerificationToken: rawToken
  });
});

// 9. Profile Photo Upload (All 4 user types)
router.post('/upload-avatar', authenticateToken, upload.single('avatar'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please choose an image file to upload.' });
  }

  const buffer = req.file.buffer;

  // Validate magic bytes for JPEG, PNG, WebP
  const isJpeg = buffer.length > 3 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
  const isPng = buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
  const isWebp = buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    return res.status(400).json({ error: 'Invalid image format. Only official JPEG, PNG, or WebP images are allowed.' });
  }

  const ext = isPng ? '.png' : isWebp ? '.webp' : '.jpg';
  const filename = `avatar-${req.user.id}-${Date.now()}${ext}`;
  const filepath = path.join(uploadsDir, filename);

  try {
    fs.writeFileSync(filepath, buffer);

    const avatarUrl = `/uploads/avatars/${filename}`;

    // Update users table
    db.prepare('UPDATE users SET avatar = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(avatarUrl, req.user.id);

    // Update specific role profile
    if (req.user.role === 'student') {
      db.prepare('UPDATE student_profiles SET profile_photo = ? WHERE user_id = ?').run(avatarUrl, req.user.id);
    } else if (req.user.role === 'mentor') {
      db.prepare('UPDATE mentor_profiles SET profile_photo = ? WHERE user_id = ?').run(avatarUrl, req.user.id);
    } else if (req.user.role === 'faculty') {
      db.prepare('UPDATE faculty_profiles SET profile_photo = ? WHERE user_id = ?').run(avatarUrl, req.user.id);
    }

    logAudit(req.user.id, 'PROFILE_PHOTO_UPDATED', 'user', req.user.id, `User updated profile photo.`);

    res.json({
      message: 'Profile photo updated successfully!',
      avatarUrl
    });
  } catch (err) {
    console.error('Avatar upload error:', err);
    res.status(500).json({ error: 'Failed to save profile photo.' });
  }
});

// 10. Current User Profile
router.get('/me', authenticateToken, (req, res) => {
  const fullUser = getUserWithProfile(req.user.id);
  if (!fullUser) {
    return res.status(404).json({ error: 'User not found.' });
  }
  res.json({ user: fullUser });
});

// 11. Demo Accounts Directory (with faculty included)
router.get('/demo-accounts', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.status, u.avatar,
           COALESCE(sp.department, mp.department, fp.department, 'Administration') as department,
           COALESCE(mp.job_role, fp.designation, 'Student Mentee') as job_title,
           mp.approval_status
    FROM users u
    LEFT JOIN student_profiles sp ON u.id = sp.user_id
    LEFT JOIN mentor_profiles mp ON u.id = mp.user_id
    LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
    ORDER BY 
      CASE u.role 
        WHEN 'admin' THEN 1 
        WHEN 'faculty' THEN 2 
        WHEN 'mentor' THEN 3 
        ELSE 4 
      END, u.id ASC
  `).all();

  res.json({ accounts: users });
});

// 12. Instant Demo Account Login
router.post('/demo-login', (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Please specify account email.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
  if (!user) {
    return res.status(404).json({ error: 'Demo account not found.' });
  }

  const token = generateToken(user);
  const fullUser = getUserWithProfile(user.id);

  res.json({
    message: `Logged in as ${user.name}`,
    token,
    user: fullUser
  });
});

// 13. Change Password for Authenticated Users (Student, Mentor, Faculty, Admin)
const handleChangePassword = (req, res) => {
  const userId = req.user.id;
  const { current_password, new_password, confirm_password } = req.body;

  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }

  if (new_password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  if (confirm_password && new_password !== confirm_password) {
    return res.status(400).json({ error: 'New password and confirmation do not match.' });
  }

  const user = db.prepare('SELECT id, name, email, password_hash FROM users WHERE id = ?').get(userId);
  if (!user || !comparePassword(current_password, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  const newHash = hashPassword(new_password);
  db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newHash, userId);

  logAudit(userId, 'PASSWORD_CHANGED', 'user', userId, `User ${user.name} (${user.email}) changed account password.`);

  createNotification(
    userId,
    'Password Changed Successfully',
    'Your account password was updated successfully. If you did not make this change, please contact college administration immediately.',
    'info'
  );

  res.json({ message: 'Password changed successfully.' });
};

router.put('/change-password', authenticateToken, handleChangePassword);
router.post('/change-password', authenticateToken, handleChangePassword);

export default router;
