import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'mentoring.sqlite');

export const db = new DatabaseSync(dbPath);

// Enable foreign keys
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'mentor', 'admin', 'faculty')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'suspended', 'rejected')),
      avatar TEXT,
      is_email_verified INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL,
      department TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      section TEXT DEFAULT 'A',
      phone TEXT,
      personal_email TEXT,
      professional_email TEXT,
      profile_photo TEXT,
      career_interests TEXT NOT NULL,
      skills_to_develop TEXT NOT NULL,
      mentoring_goals TEXT NOT NULL,
      preferred_language DEFAULT 'English',
      preferred_meeting_mode TEXT DEFAULT 'Hybrid',
      guidelines_accepted INTEGER DEFAULT 1,
      verification_status TEXT DEFAULT 'Verified' CHECK(verification_status IN ('Pending', 'Verified', 'Rejected', 'Needs Review')),
      rejection_reason TEXT,
      verified_by INTEGER REFERENCES users(id),
      verified_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS mentor_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      alumni_id TEXT,
      graduation_year INTEGER NOT NULL,
      department TEXT NOT NULL,
      company TEXT NOT NULL,
      job_role TEXT NOT NULL,
      industry TEXT NOT NULL,
      years_of_experience INTEGER NOT NULL,
      areas_of_expertise TEXT NOT NULL,
      preferred_mentoring_topics TEXT NOT NULL,
      preferred_student_department TEXT,
      preferred_student_year TEXT,
      phone TEXT,
      personal_email TEXT,
      professional_email TEXT,
      profile_photo TEXT,
      preferred_language TEXT DEFAULT 'English',
      preferred_meeting_mode TEXT DEFAULT 'Hybrid',
      max_mentees INTEGER DEFAULT 3,
      availability_schedule TEXT,
      meeting_link TEXT,
      bio TEXT NOT NULL,
      approval_status TEXT DEFAULT 'pending' CHECK(approval_status IN ('pending', 'approved', 'rejected')),
      approved_at DATETIME,
      guidelines_accepted INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS faculty_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      employee_id TEXT,
      department TEXT NOT NULL,
      designation TEXT NOT NULL,
      phone TEXT,
      personal_email TEXT,
      professional_email TEXT,
      profile_photo TEXT,
      approval_status TEXT DEFAULT 'approved' CHECK(approval_status IN ('pending', 'approved', 'rejected')),
      is_verified INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS faculty_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      permission_key TEXT NOT NULL,
      granted_by INTEGER REFERENCES users(id),
      granted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(faculty_user_id, permission_key)
    );

    CREATE TABLE IF NOT EXISTS permission_definitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      permission_key TEXT UNIQUE NOT NULL,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      category TEXT DEFAULT 'Custom',
      associated_action TEXT DEFAULT 'none',
      is_system INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_perm_def_key ON permission_definitions(permission_key);
    CREATE INDEX IF NOT EXISTS idx_perm_def_active ON permission_definitions(is_active);

    CREATE TABLE IF NOT EXISTS record_error_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reported_by INTEGER NOT NULL REFERENCES users(id),
      department TEXT NOT NULL,
      record_type TEXT NOT NULL CHECK(record_type IN ('student', 'mentor', 'assignment', 'other')),
      record_id INTEGER,
      issue_category TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'investigating', 'resolved', 'dismissed')),
      resolved_by INTEGER REFERENCES users(id),
      resolution_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      resolved_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_by INTEGER REFERENCES users(id),
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS auth_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('password_reset', 'email_verification')),
      expires_at DATETIME NOT NULL,
      used_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_auth_tokens_hash ON auth_tokens(token_hash, type);

    CREATE TABLE IF NOT EXISTS password_reset_otps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      attempts_count INTEGER DEFAULT 0,
      max_attempts INTEGER DEFAULT 5,
      is_verified INTEGER DEFAULT 0,
      verified_at DATETIME,
      reset_token_hash TEXT,
      reset_token_expires_at DATETIME,
      is_consumed INTEGER DEFAULT 0,
      consumed_at DATETIME,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_reset_otps_user ON password_reset_otps(user_id, is_consumed);
    CREATE INDEX IF NOT EXISTS idx_reset_token_hash ON password_reset_otps(reset_token_hash);

    CREATE TABLE IF NOT EXISTS mentor_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_by INTEGER REFERENCES users(id),
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'terminated', 'reassigned')),
      notes TEXT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_student_active_assignment 
    ON mentor_assignments(student_id) WHERE status = 'active';

    CREATE TABLE IF NOT EXISTS mentoring_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      meeting_mode TEXT NOT NULL CHECK(meeting_mode IN ('Online', 'In-Person', 'Hybrid')),
      meeting_link TEXT,
      session_topic TEXT NOT NULL,
      agenda TEXT,
      status TEXT NOT NULL DEFAULT 'Requested' CHECK(status IN ('Requested', 'Accepted', 'Declined', 'Rescheduled', 'Completed', 'Cancelled')),
      mentor_notes TEXT,
      action_items TEXT,
      decline_reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mentoring_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      target_date TEXT,
      progress_percentage INTEGER DEFAULT 0,
      status TEXT DEFAULT 'In Progress' CHECK(status IN ('Not Started', 'In Progress', 'Completed')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS session_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER UNIQUE NOT NULL REFERENCES mentoring_sessions(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id),
      mentor_id INTEGER NOT NULL REFERENCES users(id),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      feedback_text TEXT NOT NULL,
      key_takeaways TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      target_audience TEXT NOT NULL DEFAULT 'all' CHECK(target_audience IN ('all', 'students', 'mentors', 'faculty')),
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      location TEXT NOT NULL,
      speaker TEXT NOT NULL,
      speaker_role TEXT,
      category TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      url TEXT NOT NULL,
      shared_by_user_id INTEGER REFERENCES users(id),
      is_college_official INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER REFERENCES users(id),
      actor_id INTEGER REFERENCES users(id),
      department TEXT,
      action_type TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      description TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mentor_match_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Rejected')),
      message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      responded_at DATETIME
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_pending_match_request 
    ON mentor_match_requests(student_id, mentor_id) WHERE status = 'Pending';

    CREATE TABLE IF NOT EXISTS email_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      notification_type TEXT NOT NULL CHECK(notification_type IN ('Request received', 'Request accepted', 'request_received', 'request_accepted')),
      request_id INTEGER NOT NULL REFERENCES mentor_match_requests(id) ON DELETE CASCADE,
      recipient_email TEXT NOT NULL,
      recipient_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Sent', 'Failed')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      sent_at DATETIME,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_email_notifications_req_type 
    ON email_notifications(request_id, notification_type);

    CREATE INDEX IF NOT EXISTS idx_email_notifications_status 
    ON email_notifications(status);

    CREATE INDEX IF NOT EXISTS idx_email_notifications_recipient 
    ON email_notifications(recipient_email);

    CREATE TABLE IF NOT EXISTS student_verification_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      previous_status TEXT,
      new_status TEXT NOT NULL CHECK(new_status IN ('Pending', 'Verified', 'Rejected', 'Needs Review')),
      reviewed_by INTEGER REFERENCES users(id),
      rejection_reason TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT UNIQUE NOT NULL COLLATE NOCASE,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mentor_change_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assignment_id INTEGER NOT NULL REFERENCES mentor_assignments(id) ON DELETE CASCADE,
      current_mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      additional_details TEXT,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
      reviewed_by INTEGER REFERENCES users(id),
      reviewer_comments TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      responded_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS mentor_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER NOT NULL REFERENCES mentor_assignments(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(assignment_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS admin_seen_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      record_id INTEGER NOT NULL,
      seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(category, record_id)
    );
    CREATE INDEX IF NOT EXISTS idx_admin_seen_cat_rec ON admin_seen_records(category, record_id);

    CREATE TABLE IF NOT EXISTS user_seen_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      record_id INTEGER NOT NULL,
      seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, category, record_id)
    );
    CREATE INDEX IF NOT EXISTS idx_user_seen_cat_rec ON user_seen_records(user_id, category, record_id);
  `);

  // Ensure category column exists in notifications table
  try {
    const notifCols = db.prepare("PRAGMA table_info(notifications)").all().map(c => c.name);
    if (!notifCols.includes('category')) {
      db.exec("ALTER TABLE notifications ADD COLUMN category TEXT DEFAULT NULL;");
    }
  } catch (err) {}

  // Safe idempotent migration for users table to support 'faculty' role and new columns
  try {
    const userTableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()?.sql || '';
    if (userTableSql && !userTableSql.includes("'faculty'")) {
      db.exec('PRAGMA foreign_keys = OFF;');
      db.exec(`
        CREATE TABLE users_upgraded (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('student', 'mentor', 'admin', 'faculty')),
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'suspended', 'rejected')),
          avatar TEXT,
          is_email_verified INTEGER DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO users_upgraded (id, name, email, password_hash, role, status, created_at, updated_at)
        SELECT id, name, email, password_hash, role, status, created_at, updated_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_upgraded RENAME TO users;
      `);
      db.exec('PRAGMA foreign_keys = ON;');
    }
  } catch (err) {
    console.error('Safe users migration error:', err);
  }

  // Safe column additions for existing tables
  try { db.exec('ALTER TABLE users ADD COLUMN avatar TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE users ADD COLUMN is_email_verified INTEGER DEFAULT 1;'); } catch (e) {}
  try { db.exec('ALTER TABLE student_profiles ADD COLUMN personal_email TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE student_profiles ADD COLUMN profile_photo TEXT;'); } catch (e) {}
  try { db.exec("ALTER TABLE student_profiles ADD COLUMN section TEXT DEFAULT 'A';"); } catch (e) {}
  try { db.exec("ALTER TABLE student_profiles ADD COLUMN verification_status TEXT DEFAULT 'Verified';"); } catch (e) {}
  try { db.exec('ALTER TABLE student_profiles ADD COLUMN rejection_reason TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE student_profiles ADD COLUMN verified_by INTEGER REFERENCES users(id);'); } catch (e) {}
  try { db.exec('ALTER TABLE student_profiles ADD COLUMN verified_at DATETIME;'); } catch (e) {}
  try { db.exec('ALTER TABLE mentor_profiles ADD COLUMN phone TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE mentor_profiles ADD COLUMN personal_email TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE mentor_profiles ADD COLUMN professional_email TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE mentor_profiles ADD COLUMN profile_photo TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE mentor_profiles ADD COLUMN linkedin_url TEXT;'); } catch (e) {}
  try { db.exec("ALTER TABLE mentor_profiles ADD COLUMN employment_status TEXT DEFAULT 'Employed Full-time';"); } catch (e) {}
  try { db.exec('ALTER TABLE audit_logs ADD COLUMN actor_id INTEGER REFERENCES users(id);'); } catch (e) {}
  try { db.exec('ALTER TABLE audit_logs ADD COLUMN department TEXT;'); } catch (e) {}
  try { db.exec('ALTER TABLE student_profiles ADD COLUMN department_id INTEGER REFERENCES departments(id);'); } catch (e) {}
  try { db.exec('ALTER TABLE mentor_profiles ADD COLUMN department_id INTEGER REFERENCES departments(id);'); } catch (e) {}
  try { db.exec('ALTER TABLE faculty_profiles ADD COLUMN department_id INTEGER REFERENCES departments(id);'); } catch (e) {}

  // Seed default official departments if empty
  try {
    const deptCount = db.prepare('SELECT COUNT(*) as c FROM departments').get()?.c || 0;
    if (deptCount === 0) {
      const defaultDepts = [
        { code: 'CSE', name: 'Computer Science & Engineering' },
        { code: 'DS_AI', name: 'Data Science & AI' },
        { code: 'ECE', name: 'Electronics & Communication' },
        { code: 'IT', name: 'Information Technology' },
        { code: 'MECH', name: 'Mechanical Engineering' },
        { code: 'CIVIL', name: 'Civil Engineering' },
        { code: 'BIOTECH', name: 'Biotechnology & Bioengineering' },
        { code: 'EEE', name: 'Electrical & Electronics' }
      ];
      const insertDept = db.prepare("INSERT OR IGNORE INTO departments (code, name, status) VALUES (?, ?, 'active')");
      for (const d of defaultDepts) {
        insertDept.run(d.code, d.name);
      }
    }
    // Backfill department_id for existing profiles
    db.exec(`
      UPDATE student_profiles 
      SET department_id = (SELECT id FROM departments WHERE name = student_profiles.department COLLATE NOCASE) 
      WHERE department_id IS NULL;

      UPDATE mentor_profiles 
      SET department_id = (SELECT id FROM departments WHERE name = mentor_profiles.department COLLATE NOCASE) 
      WHERE department_id IS NULL;

      UPDATE faculty_profiles 
      SET department_id = (SELECT id FROM departments WHERE name = faculty_profiles.department COLLATE NOCASE) 
      WHERE department_id IS NULL;
    `);
  } catch (err) {
    console.error('Department seed/backfill error:', err);
  }

  // Backfill existing student verification records
  try {
    db.exec("UPDATE student_profiles SET verification_status = 'Verified' WHERE verification_status IS NULL;");
    db.exec("UPDATE student_profiles SET section = 'A' WHERE section IS NULL OR section = '';");
  } catch (e) {}

  // Initialize Default Settings if not yet present
  try {
    const cap = db.prepare("SELECT value FROM system_settings WHERE key = 'default_mentor_capacity'").get();
    if (!cap) {
      db.prepare("INSERT INTO system_settings (key, value) VALUES ('default_mentor_capacity', '3')").run();
    }
    const dom = db.prepare("SELECT value FROM system_settings WHERE key = 'college_email_domains'").get();
    if (!dom) {
      db.prepare("INSERT INTO system_settings (key, value) VALUES ('college_email_domains', 'gprec.ac.in,college.edu')").run();
    }
  } catch (e) {
    console.error('Settings init error:', e);
  }

  // Backfill existing seed records with realistic contact details if missing
  try {
    db.exec(`
      UPDATE student_profiles
      SET personal_email = (
        SELECT LOWER(REPLACE(name, ' ', '.')) || '@gmail.com'
        FROM users WHERE users.id = student_profiles.user_id
      )
      WHERE personal_email IS NULL OR personal_email = '';
    `);

    db.exec(`
      UPDATE mentor_profiles
      SET phone = '+91 98490 ' || printf('%05d', 20000 + user_id)
      WHERE phone IS NULL OR phone = '';
    `);

    db.exec(`
      UPDATE mentor_profiles
      SET personal_email = (
        SELECT LOWER(SUBSTR(email, 1, INSTR(email, '@') - 1)) || '.personal@alumni.org'
        FROM users WHERE users.id = mentor_profiles.user_id
      )
      WHERE personal_email IS NULL OR personal_email = '';
    `);
  } catch (e) {
    console.error('Contact backfill warning:', e);
  }

  // Seed the 10 predefined faculty system permissions if missing
  try {
    const permInsert = db.prepare(`
      INSERT OR IGNORE INTO permission_definitions (permission_key, name, description, category, associated_action, is_system, is_active)
      VALUES (?, ?, ?, ?, ?, 1, 1)
    `);
    const defaultPermissions = [
      ['view_department_records', 'View Department Records', 'Browse student and alumni rosters isolated strictly to own academic department.', 'Department Records', 'view_department_records'],
      ['track_verification_status', 'Track Verification Status', 'Monitor profile verification status and completeness metrics for departmental members.', 'Verification', 'track_verification_status'],
      ['report_record_errors', 'Report Record Errors', 'Flag inaccurate student or mentor data and submit discrepancy reports to administration.', 'Error Reporting', 'report_record_errors'],
      ['approve_student_records', 'Approve Student Records', 'Authorize and verify student registrations and academic eligibility within the department.', 'Approvals', 'approve_student_records'],
      ['approve_alumni_records', 'Approve Alumni Records', 'Verify and approve graduating alumni mentors registering under this department.', 'Approvals', 'approve_alumni_records'],
      ['launch_mentoring_rounds', 'Launch Mentoring Rounds', 'Open and coordinate departmental mentoring application cycles and cohorts.', 'Workflows', 'launch_mentoring_rounds'],
      ['match_students_mentors', 'Match Students & Mentors', 'Pair unassigned departmental students with available departmental alumni mentors.', 'Matching', 'match_students_mentors'],
      ['manage_department_workflows', 'Manage Department Workflows', 'Configure departmental rules, onboarding checklists, and mentorship workflows.', 'Workflows', 'manage_department_workflows'],
      ['view_department_reports', 'View Department Reports', 'Access real-time departmental statistics, mentoring engagement, and feedback metrics.', 'Analytics', 'view_department_reports'],
      ['export_department_reports', 'Export Department Reports', 'Download departmental analytics and rosters in PDF, Excel (.xlsx), and CSV formats.', 'Analytics', 'export_department_reports']
    ];
    for (const p of defaultPermissions) {
      permInsert.run(...p);
    }
  } catch (err) {
    console.error('Failed to seed permission_definitions:', err);
  }

  // Initialize admin_seen_records baseline if empty so existing baseline records are initially marked seen
  try {
    const seenCount = db.prepare('SELECT COUNT(*) as c FROM admin_seen_records').get()?.c || 0;
    if (seenCount === 0) {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'students', id FROM users WHERE role = 'student';
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'mentors', id FROM users WHERE role = 'mentor';
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'assignments', id FROM mentor_assignments;
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'matching', id FROM mentor_match_requests;
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'approvals', u.id FROM users u JOIN mentor_profiles mp ON u.id = mp.user_id WHERE u.role = 'mentor' AND mp.approval_status = 'pending';
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'change_requests', id FROM mentor_change_requests;
        INSERT OR IGNORE INTO admin_seen_records (category, record_id) SELECT 'feedback', id FROM mentor_feedback;
      `);
    }
  } catch (err) {
    console.error('Failed to initialize admin_seen_records baseline:', err);
  }

  // Initialize user_seen_records baseline if empty so existing historical records are initially marked seen
  try {
    const userSeenCount = db.prepare('SELECT COUNT(*) as c FROM user_seen_records').get()?.c || 0;
    if (userSeenCount === 0) {
      db.exec(`
        -- Student historical records baseline
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT student_id, 'requests', id FROM mentor_match_requests WHERE student_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT student_id, 'sessions', id FROM mentoring_sessions WHERE student_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT student_id, 'overview', id FROM mentor_assignments WHERE student_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT student_id, 'overview', id FROM mentor_change_requests WHERE student_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT student_id, 'goals', id FROM mentoring_goals WHERE student_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT u.id, 'resources', r.id FROM users u CROSS JOIN resources r WHERE u.role = 'student';

        -- Mentor historical records baseline
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT mentor_id, 'requests', id FROM mentor_match_requests WHERE mentor_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT mentor_id, 'mentees', id FROM mentor_assignments WHERE mentor_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT mentor_id, 'sessions', id FROM mentoring_sessions WHERE mentor_id IS NOT NULL;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT mentor_id, 'overview', id FROM mentor_feedback WHERE mentor_id IS NOT NULL;

        -- Faculty historical records baseline (by department)
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT f.user_id, 'students', sp.user_id 
        FROM faculty_profiles f 
        JOIN student_profiles sp ON f.department = sp.department;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT f.user_id, 'mentors', mp.user_id 
        FROM faculty_profiles f 
        JOIN mentor_profiles mp ON f.department = mp.department;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT f.user_id, 'change_requests', mcr.id 
        FROM faculty_profiles f 
        JOIN student_profiles sp ON f.department = sp.department
        JOIN mentor_change_requests mcr ON sp.user_id = mcr.student_id;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT f.user_id, 'assignments', ma.id 
        FROM faculty_profiles f 
        JOIN student_profiles sp ON f.department = sp.department
        JOIN mentor_assignments ma ON sp.user_id = ma.student_id;

        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT f.user_id, 'errors', er.id 
        FROM faculty_profiles f 
        JOIN record_error_reports er ON f.department = er.department OR er.department IS NULL;
      `);
    }
  } catch (err) {
    console.error('Failed to initialize user_seen_records baseline:', err);
  }
}

// System Settings Helpers
export function getSetting(key, defaultValue = null) {
  try {
    const row = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(key);
    return row ? row.value : defaultValue;
  } catch (err) {
    return defaultValue;
  }
}

export function setSetting(key, value, userId = null) {
  try {
    const stmt = db.prepare(`
      INSERT INTO system_settings (key, value, updated_by, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET 
        value = excluded.value, 
        updated_by = excluded.updated_by, 
        updated_at = CURRENT_TIMESTAMP
    `);
    stmt.run(key, String(value), userId);
    return true;
  } catch (err) {
    console.error('Failed to set system setting:', err);
    return false;
  }
}

// Faculty Permissions & Permission Definitions Helpers
export function getAllPermissionDefinitions() {
  try {
    return db.prepare(`
      SELECT pd.*, u.name as creator_name
      FROM permission_definitions pd
      LEFT JOIN users u ON pd.created_by = u.id
      ORDER BY pd.is_system DESC, pd.name ASC
    `).all();
  } catch (err) {
    console.error('Failed to get all permission definitions:', err);
    return [];
  }
}

export function getPermissionDefinitionById(id) {
  try {
    return db.prepare(`
      SELECT pd.*, u.name as creator_name
      FROM permission_definitions pd
      LEFT JOIN users u ON pd.created_by = u.id
      WHERE pd.id = ?
    `).get(id);
  } catch (err) {
    console.error('Failed to get permission definition by id:', err);
    return null;
  }
}

export function getPermissionDefinitionByKey(key) {
  try {
    return db.prepare(`
      SELECT pd.*, u.name as creator_name
      FROM permission_definitions pd
      LEFT JOIN users u ON pd.created_by = u.id
      WHERE pd.permission_key = ?
    `).get(key);
  } catch (err) {
    console.error('Failed to get permission definition by key:', err);
    return null;
  }
}

export function createPermissionDefinition({ name, description, associated_action = 'none', category = 'Custom', created_by = null }) {
  const trimmedName = String(name || '').trim();
  const trimmedDesc = String(description || '').trim();

  if (!trimmedName) {
    throw new Error('Permission Name is required and cannot be empty.');
  }
  if (!trimmedDesc) {
    throw new Error('Permission Description is required and cannot be empty.');
  }

  // Check for duplicate name (case-insensitive)
  const existingByName = db.prepare('SELECT id, name FROM permission_definitions WHERE LOWER(TRIM(name)) = LOWER(?)').get(trimmedName);
  if (existingByName) {
    throw new Error(`A permission with name "${trimmedName}" already exists.`);
  }

  // Generate unique permission key slug
  let baseKey = trimmedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!baseKey) {
    baseKey = 'custom_perm_' + Date.now();
  }

  let finalKey = baseKey;
  let suffix = 1;
  while (db.prepare('SELECT id FROM permission_definitions WHERE permission_key = ?').get(finalKey)) {
    finalKey = `${baseKey}_${suffix}`;
    suffix++;
  }

  const validAction = String(associated_action || 'none').trim();

  const stmt = db.prepare(`
    INSERT INTO permission_definitions (
      permission_key, name, description, category, associated_action, is_system, is_active, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 0, 1, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  const result = stmt.run(finalKey, trimmedName, trimmedDesc, category, validAction, created_by);
  return getPermissionDefinitionById(result.lastInsertRowid);
}

export function updatePermissionDefinition(id, { name, description, associated_action, is_active }) {
  const perm = getPermissionDefinitionById(id);
  if (!perm) {
    throw new Error('Permission not found.');
  }

  // Prevent modifying key or name or deactivating predefined system permissions
  if (perm.is_system === 1) {
    if (name !== undefined && name.trim() !== perm.name) {
      throw new Error('Original predefined system permissions cannot be renamed.');
    }
    if (is_active !== undefined && Number(is_active) === 0) {
      throw new Error('Original predefined system permissions cannot be deactivated.');
    }
    const newDesc = description !== undefined ? String(description).trim() : perm.description;
    db.prepare(`
      UPDATE permission_definitions 
      SET description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(newDesc, id);
    return getPermissionDefinitionById(id);
  }

  // Custom permission updates
  let updatedName = perm.name;
  if (name !== undefined) {
    const trimmedName = String(name).trim();
    if (!trimmedName) throw new Error('Permission Name cannot be empty.');
    if (trimmedName.toLowerCase() !== perm.name.toLowerCase()) {
      const existing = db.prepare('SELECT id FROM permission_definitions WHERE LOWER(TRIM(name)) = LOWER(?) AND id != ?').get(trimmedName, id);
      if (existing) throw new Error(`Another permission with name "${trimmedName}" already exists.`);
    }
    updatedName = trimmedName;
  }

  const updatedDesc = description !== undefined ? String(description).trim() : perm.description;
  if (!updatedDesc) throw new Error('Permission Description cannot be empty.');

  const updatedAction = associated_action !== undefined ? String(associated_action).trim() : perm.associated_action;
  const updatedActive = is_active !== undefined ? (Number(is_active) ? 1 : 0) : perm.is_active;

  db.prepare(`
    UPDATE permission_definitions 
    SET name = ?, description = ?, associated_action = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(updatedName, updatedDesc, updatedAction, updatedActive, id);

  return getPermissionDefinitionById(id);
}

export function togglePermissionStatus(id) {
  const perm = getPermissionDefinitionById(id);
  if (!perm) throw new Error('Permission not found.');
  if (perm.is_system === 1) {
    throw new Error('Predefined system permissions cannot be deactivated.');
  }

  const newStatus = perm.is_active === 1 ? 0 : 1;
  db.prepare(`
    UPDATE permission_definitions 
    SET is_active = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(newStatus, id);

  return getPermissionDefinitionById(id);
}

export function deletePermissionDefinition(id) {
  const perm = getPermissionDefinitionById(id);
  if (!perm) throw new Error('Permission not found.');
  if (perm.is_system === 1) {
    throw new Error('Predefined system permissions cannot be deleted.');
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare('DELETE FROM faculty_permissions WHERE permission_key = ?').run(perm.permission_key);
    db.prepare('DELETE FROM permission_definitions WHERE id = ?').run(id);
    db.exec('COMMIT;');
    return true;
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    throw err;
  }
}

// Faculty Permissions Helpers
export function getFacultyPermissions(facultyUserId, includeInactive = false) {
  try {
    if (includeInactive) {
      const rows = db.prepare('SELECT permission_key FROM faculty_permissions WHERE faculty_user_id = ?').all(facultyUserId);
      return rows.map(r => r.permission_key);
    }
    const rows = db.prepare(`
      SELECT fp.permission_key 
      FROM faculty_permissions fp
      JOIN permission_definitions pd ON fp.permission_key = pd.permission_key
      WHERE fp.faculty_user_id = ? AND pd.is_active = 1
    `).all(facultyUserId);
    return rows.map(r => r.permission_key);
  } catch (err) {
    console.error('Failed to get faculty permissions:', err);
    return [];
  }
}

export function hasFacultyPermission(facultyUserId, permissionKeyOrAction) {
  try {
    if (!facultyUserId || !permissionKeyOrAction) return false;

    // 1. Direct permission check (must be active in permission_definitions)
    const direct = db.prepare(`
      SELECT fp.id FROM faculty_permissions fp
      JOIN permission_definitions pd ON fp.permission_key = pd.permission_key
      WHERE fp.faculty_user_id = ? AND fp.permission_key = ? AND pd.is_active = 1
    `).get(facultyUserId, permissionKeyOrAction);
    if (direct) return true;

    // 2. Associated application action check (must be active and associated with requested action)
    const associated = db.prepare(`
      SELECT fp.id FROM faculty_permissions fp
      JOIN permission_definitions pd ON fp.permission_key = pd.permission_key
      WHERE fp.faculty_user_id = ? AND pd.associated_action = ? AND pd.is_active = 1
    `).get(facultyUserId, permissionKeyOrAction);
    if (associated) return true;

    return false;
  } catch (err) {
    console.error('Error checking faculty permission:', err);
    return false;
  }
}

export function setFacultyPermissions(facultyUserId, permissionKeys, adminId = null) {
  try {
    db.exec('BEGIN TRANSACTION;');
    db.prepare('DELETE FROM faculty_permissions WHERE faculty_user_id = ?').run(facultyUserId);
    const insertStmt = db.prepare(`
      INSERT INTO faculty_permissions (faculty_user_id, permission_key, granted_by)
      VALUES (?, ?, ?)
    `);
    for (const key of permissionKeys) {
      insertStmt.run(facultyUserId, key, adminId);
    }
    db.exec('COMMIT;');
    return true;
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Failed to set faculty permissions:', err);
    return false;
  }
}

export function logAudit(actorId, actionType, targetType, targetId, description, department = null) {
  try {
    const stmt = db.prepare(`
      INSERT INTO audit_logs (admin_id, actor_id, department, action_type, target_type, target_id, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(actorId, actorId, department, actionType, targetType, targetId, description);
  } catch (err) {
    console.error('Audit log failed:', err);
  }
}

export function createNotification(userId, title, message, type = 'info', category = null) {
  try {
    const stmt = db.prepare(`
      INSERT INTO notifications (user_id, title, message, type, category)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(userId, title, message, type, category);
  } catch (err) {
    console.error('Notification creation failed:', err);
  }
}

// Admin Unseen Record Notification Counts & Read Status
export function getAdminNotificationCounts() {
  try {
    // 1. New student registrations unseen by admin
    const students = db.prepare(`
      SELECT COUNT(*) as count FROM users 
      WHERE role = 'student' 
        AND id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'students')
    `).get()?.count || 0;

    // 2. New mentor registrations unseen by admin
    const mentors = db.prepare(`
      SELECT COUNT(*) as count FROM users 
      WHERE role = 'mentor' 
        AND id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'mentors')
    `).get()?.count || 0;

    // 3. New mentor assignments unseen by admin
    const assignments = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_assignments 
      WHERE id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'assignments')
    `).get()?.count || 0;

    // 4. New mentor match requests from students unseen by admin
    const matching = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_match_requests 
      WHERE id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'matching')
    `).get()?.count || 0;

    // 5. Pending mentor approvals unseen by admin
    const approvals = db.prepare(`
      SELECT COUNT(*) as count FROM users u
      JOIN mentor_profiles mp ON u.id = mp.user_id
      WHERE u.role = 'mentor' AND mp.approval_status = 'pending'
        AND u.id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'approvals')
    `).get()?.count || 0;

    // 6. Mentor change requests unseen by admin
    const change_requests = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_change_requests 
      WHERE status = 'Pending' 
        AND id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'change_requests')
    `).get()?.count || 0;

    // 7. New mentorship feedback unseen by admin
    const feedback = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_feedback 
      WHERE id NOT IN (SELECT record_id FROM admin_seen_records WHERE category = 'feedback')
    `).get()?.count || 0;

    const totalUnseen = students + mentors + assignments + matching + approvals + change_requests + feedback;

    return {
      students,
      mentors,
      assignments,
      matching,
      approvals,
      change_requests,
      feedback,
      totalUnseen
    };
  } catch (err) {
    console.error('Failed to get admin notification counts:', err);
    return {
      students: 0,
      mentors: 0,
      assignments: 0,
      matching: 0,
      approvals: 0,
      change_requests: 0,
      feedback: 0,
      totalUnseen: 0
    };
  }
}

export function markAdminRecordsSeen(category) {
  try {
    const cat = String(category || '').toLowerCase().trim();
    if (cat === 'students' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'students', id FROM users WHERE role = 'student';
      `);
    }
    if (cat === 'mentors' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'mentors', id FROM users WHERE role = 'mentor';
      `);
    }
    if (cat === 'assignments' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'assignments', id FROM mentor_assignments;
      `);
    }
    if (cat === 'matching' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'matching', id FROM mentor_match_requests;
      `);
    }
    if (cat === 'approvals' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'approvals', u.id FROM users u
        JOIN mentor_profiles mp ON u.id = mp.user_id
        WHERE u.role = 'mentor' AND mp.approval_status = 'pending';
      `);
    }
    if (cat === 'change_requests' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'change_requests', id FROM mentor_change_requests;
      `);
    }
    if (cat === 'feedback' || cat === 'all') {
      db.exec(`
        INSERT OR IGNORE INTO admin_seen_records (category, record_id)
        SELECT 'feedback', id FROM mentor_feedback;
      `);
    }
    return getAdminNotificationCounts();
  } catch (err) {
    console.error(`Failed to mark admin records seen for category ${category}:`, err);
    return getAdminNotificationCounts();
  }
}

// =========================================================================
// Student Notification Counts & Read Status
// =========================================================================
export function getStudentNotificationCounts(studentId) {
  try {
    if (!studentId) return { overview: 0, requests: 0, sessions: 0, goals: 0, resources: 0, profile: 0, totalUnseen: 0 };

    // 1. Match requests: new response, acceptance, or decline unseen by student
    const requestsDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_match_requests
      WHERE student_id = ?
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'requests')
    `).get(studentId, studentId)?.count || 0;

    const requestsNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'requests' OR title LIKE '%Match%' OR title LIKE '%Mentorship%') AND is_read = 0
    `).get(studentId)?.count || 0;
    const requests = Math.max(requestsDb, requestsNotif);

    // 2. Mentoring sessions: session status changes, new confirmations, completions unseen by student
    const sessionsDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentoring_sessions
      WHERE student_id = ?
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'sessions')
    `).get(studentId, studentId)?.count || 0;

    const sessionsNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'sessions' OR title LIKE '%Session%') AND is_read = 0
    `).get(studentId)?.count || 0;
    const sessions = Math.max(sessionsDb, sessionsNotif);

    // 3. Overview: new mentor assignment or mentor change request approval/rejection
    const assignmentsDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_assignments
      WHERE student_id = ?
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'overview')
    `).get(studentId, studentId)?.count || 0;

    const changeRequestsDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_change_requests
      WHERE student_id = ? AND status IN ('Approved', 'Rejected')
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'overview')
    `).get(studentId, studentId)?.count || 0;

    const overviewNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'overview' OR title LIKE '%Assigned%' OR title LIKE '%Change%') AND is_read = 0
    `).get(studentId)?.count || 0;
    const overview = Math.max(assignmentsDb + changeRequestsDb, overviewNotif);

    // 4. Goals
    const goals = db.prepare(`
      SELECT COUNT(*) as count FROM mentoring_goals
      WHERE student_id = ?
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'goals')
    `).get(studentId, studentId)?.count || 0;

    // 5. Resources: newly shared learning resources
    const resources = db.prepare(`
      SELECT COUNT(*) as count FROM resources
      WHERE id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'resources')
    `).get(studentId)?.count || 0;

    // 6. Profile: verification status update
    const profile = db.prepare(`
      SELECT COUNT(*) as count FROM student_verification_history
      WHERE student_id = ?
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'profile')
    `).get(studentId, studentId)?.count || 0;

    const totalUnseen = requests + sessions + overview + goals + resources + profile;

    return {
      overview,
      requests,
      sessions,
      goals,
      resources,
      profile,
      totalUnseen
    };
  } catch (err) {
    console.error('Failed to get student notification counts:', err);
    return { overview: 0, requests: 0, sessions: 0, goals: 0, resources: 0, profile: 0, totalUnseen: 0 };
  }
}

export function markStudentRecordsSeen(studentId, category) {
  try {
    if (!studentId) return { overview: 0, requests: 0, sessions: 0, goals: 0, resources: 0, profile: 0, totalUnseen: 0 };
    const cat = String(category || '').toLowerCase().trim();

    if (cat === 'requests' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'requests', id FROM mentor_match_requests WHERE student_id = ?
      `).run(studentId, studentId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'requests' OR title LIKE '%Match%' OR title LIKE '%Mentorship%')
      `).run(studentId);
    }
    if (cat === 'sessions' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'sessions', id FROM mentoring_sessions WHERE student_id = ?
      `).run(studentId, studentId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'sessions' OR title LIKE '%Session%')
      `).run(studentId);
    }
    if (cat === 'overview' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'overview', id FROM mentor_assignments WHERE student_id = ?
      `).run(studentId, studentId);
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'overview', id FROM mentor_change_requests WHERE student_id = ?
      `).run(studentId, studentId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'overview' OR title LIKE '%Assigned%' OR title LIKE '%Change%')
      `).run(studentId);
    }
    if (cat === 'goals' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'goals', id FROM mentoring_goals WHERE student_id = ?
      `).run(studentId, studentId);
    }
    if (cat === 'resources' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'resources', id FROM resources
      `).run(studentId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'resources' OR title LIKE '%Resource%')
      `).run(studentId);
    }
    if (cat === 'profile' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'profile', id FROM student_verification_history WHERE student_id = ?
      `).run(studentId, studentId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'profile' OR title LIKE '%Verification%')
      `).run(studentId);
    }
    return getStudentNotificationCounts(studentId);
  } catch (err) {
    console.error('Failed to mark student records seen:', err);
    return getStudentNotificationCounts(studentId);
  }
}

// =========================================================================
// Alumni/Mentor Notification Counts & Read Status
// =========================================================================
export function getMentorNotificationCounts(mentorId) {
  try {
    if (!mentorId) return { overview: 0, requests: 0, mentees: 0, sessions: 0, availability: 0, profile: 0, totalUnseen: 0 };

    // 1. Incoming match requests: Pending student requests unseen by mentor
    const requestsDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_match_requests
      WHERE mentor_id = ? AND status = 'Pending'
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'requests')
    `).get(mentorId, mentorId)?.count || 0;

    const requestsNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'requests' OR title LIKE '%Match%') AND is_read = 0
    `).get(mentorId)?.count || 0;
    const requests = Math.max(requestsDb, requestsNotif);

    // 2. Assigned mentees: new active mentee assignments unseen by mentor
    const menteesDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_assignments
      WHERE mentor_id = ? AND status = 'active'
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'mentees')
    `).get(mentorId, mentorId)?.count || 0;

    const menteesNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'mentees' OR title LIKE '%Mentee Assigned%') AND is_read = 0
    `).get(mentorId)?.count || 0;
    const mentees = Math.max(menteesDb, menteesNotif);

    // 3. Sessions & Requests: session requests (status='Requested') or cancellations unseen by mentor
    const sessionsDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentoring_sessions
      WHERE mentor_id = ? AND status IN ('Requested', 'Cancelled')
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'sessions')
    `).get(mentorId, mentorId)?.count || 0;

    const sessionsNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'sessions' OR title LIKE '%Session%') AND is_read = 0
    `).get(mentorId)?.count || 0;
    const sessions = Math.max(sessionsDb, sessionsNotif);

    // 4. Overview: new mentee feedback or reviews
    const overviewDb = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_feedback
      WHERE mentor_id = ?
        AND id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'overview')
    `).get(mentorId, mentorId)?.count || 0;

    const overviewNotif = db.prepare(`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ? AND (category = 'overview' OR title LIKE '%Feedback%') AND is_read = 0
    `).get(mentorId)?.count || 0;
    const overview = Math.max(overviewDb, overviewNotif);

    // 5. Profile: admin approval update
    const profile = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_profiles
      WHERE user_id = ? AND approval_status = 'approved'
        AND user_id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'profile')
    `).get(mentorId, mentorId)?.count || 0;

    const totalUnseen = requests + mentees + sessions + overview + profile;

    return {
      overview,
      requests,
      mentees,
      sessions,
      availability: 0,
      profile,
      totalUnseen
    };
  } catch (err) {
    console.error('Failed to get mentor notification counts:', err);
    return { overview: 0, requests: 0, mentees: 0, sessions: 0, availability: 0, profile: 0, totalUnseen: 0 };
  }
}

export function markMentorRecordsSeen(mentorId, category) {
  try {
    if (!mentorId) return { overview: 0, requests: 0, mentees: 0, sessions: 0, availability: 0, profile: 0, totalUnseen: 0 };
    const cat = String(category || '').toLowerCase().trim();

    if (cat === 'requests' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'requests', id FROM mentor_match_requests WHERE mentor_id = ?
      `).run(mentorId, mentorId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'requests' OR title LIKE '%Match%')
      `).run(mentorId);
    }
    if (cat === 'mentees' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'mentees', id FROM mentor_assignments WHERE mentor_id = ? AND status = 'active'
      `).run(mentorId, mentorId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'mentees' OR title LIKE '%Assigned%')
      `).run(mentorId);
    }
    if (cat === 'sessions' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'sessions', id FROM mentoring_sessions WHERE mentor_id = ?
      `).run(mentorId, mentorId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'sessions' OR title LIKE '%Session%')
      `).run(mentorId);
    }
    if (cat === 'overview' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'overview', id FROM mentor_feedback WHERE mentor_id = ?
      `).run(mentorId, mentorId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'overview' OR title LIKE '%Feedback%')
      `).run(mentorId);
    }
    if (cat === 'profile' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'profile', user_id FROM mentor_profiles WHERE user_id = ? AND approval_status = 'approved'
      `).run(mentorId, mentorId);
      db.prepare(`
        UPDATE notifications SET is_read = 1 
        WHERE user_id = ? AND (category = 'profile' OR title LIKE '%Approved%')
      `).run(mentorId);
    }
    return getMentorNotificationCounts(mentorId);
  } catch (err) {
    console.error('Failed to mark mentor records seen:', err);
    return getMentorNotificationCounts(mentorId);
  }
}

// =========================================================================
// Faculty Notification Counts & Read Status (Scoped by Department)
// =========================================================================
export function getFacultyNotificationCounts(facultyUserId, department) {
  try {
    if (!facultyUserId || !department) {
      return { overview: 0, students: 0, mentors: 0, assignments: 0, change_requests: 0, errors: 0, reports: 0, profile: 0, totalUnseen: 0 };
    }

    // 1. New student registrations awaiting verification in this department
    const students = db.prepare(`
      SELECT COUNT(*) as count FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      WHERE sp.department = ? AND sp.verification_status IN ('Pending', 'Needs Review')
        AND u.id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'students')
    `).get(department, facultyUserId)?.count || 0;

    // 2. New mentor registrations awaiting approval in this department
    const mentors = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_profiles mp
      JOIN users u ON mp.user_id = u.id
      WHERE mp.department = ? AND mp.approval_status = 'pending'
        AND u.id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'mentors')
    `).get(department, facultyUserId)?.count || 0;

    // 3. Mentoring matches unseen in this department
    const assignments = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_assignments ma
      JOIN student_profiles sp ON ma.student_id = sp.user_id
      WHERE sp.department = ?
        AND ma.id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'assignments')
    `).get(department, facultyUserId)?.count || 0;

    // 4. Mentor change requests requiring faculty action in this department
    const change_requests = db.prepare(`
      SELECT COUNT(*) as count FROM mentor_change_requests mcr
      JOIN student_profiles sp ON mcr.student_id = sp.user_id
      WHERE sp.department = ? AND mcr.status = 'Pending'
        AND mcr.id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'change_requests')
    `).get(department, facultyUserId)?.count || 0;

    // 5. Open record errors for this department
    const errors = db.prepare(`
      SELECT COUNT(*) as count FROM record_error_reports er
      WHERE (er.department = ? OR er.department IS NULL) AND er.status = 'pending'
        AND er.id NOT IN (SELECT record_id FROM user_seen_records WHERE user_id = ? AND category = 'errors')
    `).get(department, facultyUserId)?.count || 0;

    const totalUnseen = students + mentors + assignments + change_requests + errors;

    return {
      overview: 0,
      students,
      mentors,
      assignments,
      change_requests,
      errors,
      reports: 0,
      profile: 0,
      totalUnseen
    };
  } catch (err) {
    console.error('Failed to get faculty notification counts:', err);
    return { overview: 0, students: 0, mentors: 0, assignments: 0, change_requests: 0, errors: 0, reports: 0, profile: 0, totalUnseen: 0 };
  }
}

export function markFacultyRecordsSeen(facultyUserId, department, category) {
  try {
    if (!facultyUserId || !department) return { overview: 0, students: 0, mentors: 0, assignments: 0, change_requests: 0, errors: 0, reports: 0, profile: 0, totalUnseen: 0 };
    const cat = String(category || '').toLowerCase().trim();

    if (cat === 'students' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'students', sp.user_id FROM student_profiles sp WHERE sp.department = ?
      `).run(facultyUserId, department);
    }
    if (cat === 'mentors' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'mentors', mp.user_id FROM mentor_profiles mp WHERE mp.department = ?
      `).run(facultyUserId, department);
    }
    if (cat === 'assignments' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'assignments', ma.id FROM mentor_assignments ma
        JOIN student_profiles sp ON ma.student_id = sp.user_id WHERE sp.department = ?
      `).run(facultyUserId, department);
    }
    if (cat === 'change_requests' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'change_requests', mcr.id FROM mentor_change_requests mcr
        JOIN student_profiles sp ON mcr.student_id = sp.user_id WHERE sp.department = ?
      `).run(facultyUserId, department);
    }
    if (cat === 'errors' || cat === 'all') {
      db.prepare(`
        INSERT OR IGNORE INTO user_seen_records (user_id, category, record_id)
        SELECT ?, 'errors', er.id FROM record_error_reports er
        WHERE (er.department = ? OR er.department IS NULL)
      `).run(facultyUserId, department);
    }
    return getFacultyNotificationCounts(facultyUserId, department);
  } catch (err) {
    console.error('Failed to mark faculty records seen:', err);
    return getFacultyNotificationCounts(facultyUserId, department);
  }
}
