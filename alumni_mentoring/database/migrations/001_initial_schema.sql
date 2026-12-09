-- ========================================================================
-- GPREC ALUMNI MENTORING PROGRAM - VERIFIED DATABASE SCHEMA
-- Extracted verbatim from sqlite_master (server/mentoring.sqlite)
-- ========================================================================

-- [TABLE] announcements
CREATE TABLE announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      target_audience TEXT NOT NULL DEFAULT 'all' CHECK(target_audience IN ('all', 'students', 'mentors')),
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [TABLE] audit_logs
CREATE TABLE audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER REFERENCES users(id),
      action_type TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      description TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    , actor_id INTEGER REFERENCES users(id), department TEXT);

-- [TABLE] contact_inquiries
CREATE TABLE contact_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [TABLE] departments
CREATE TABLE departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT UNIQUE NOT NULL COLLATE NOCASE,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

-- [TABLE] events
CREATE TABLE events (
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

-- [TABLE] faculty_profiles
CREATE TABLE faculty_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      employee_id TEXT,
      department TEXT NOT NULL,
      designation TEXT NOT NULL,
      phone TEXT,
      personal_email TEXT,
      profile_photo TEXT,
      approval_status TEXT DEFAULT 'approved' CHECK(approval_status IN ('pending', 'approved', 'rejected')),
      is_verified INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    , department_id INTEGER REFERENCES departments(id));

-- [TABLE] mentor_assignments
CREATE TABLE mentor_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_by INTEGER REFERENCES users(id),
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'terminated', 'reassigned')),
      notes TEXT
    );

-- [TABLE] mentor_feedback
CREATE TABLE mentor_feedback (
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

-- [TABLE] mentor_profiles
CREATE TABLE mentor_profiles (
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
      preferred_language TEXT DEFAULT 'English',
      preferred_meeting_mode TEXT DEFAULT 'Hybrid',
      max_mentees INTEGER DEFAULT 3,
      availability_schedule TEXT,
      meeting_link TEXT,
      bio TEXT NOT NULL,
      approval_status TEXT DEFAULT 'pending' CHECK(approval_status IN ('pending', 'approved', 'rejected')),
      approved_at DATETIME,
      guidelines_accepted INTEGER DEFAULT 1
    , phone TEXT, personal_email TEXT, profile_photo TEXT, linkedin_url TEXT, employment_status TEXT DEFAULT 'Employed Full-time', department_id INTEGER REFERENCES departments(id), professional_email TEXT);

-- [TABLE] mentoring_goals
CREATE TABLE mentoring_goals (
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

-- [TABLE] mentoring_sessions
CREATE TABLE mentoring_sessions (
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

-- [TABLE] record_error_reports
CREATE TABLE record_error_reports (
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

-- [TABLE] resources
CREATE TABLE resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      url TEXT NOT NULL,
      shared_by_user_id INTEGER REFERENCES users(id),
      is_college_official INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [TABLE] session_feedback
CREATE TABLE session_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER UNIQUE NOT NULL REFERENCES mentoring_sessions(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id),
      mentor_id INTEGER NOT NULL REFERENCES users(id),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      feedback_text TEXT NOT NULL,
      key_takeaways TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [TABLE] student_profiles
CREATE TABLE student_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL,
      department TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      phone TEXT,
      career_interests TEXT NOT NULL,
      skills_to_develop TEXT NOT NULL,
      mentoring_goals TEXT NOT NULL,
      preferred_language TEXT DEFAULT 'English',
      preferred_meeting_mode TEXT DEFAULT 'Hybrid',
      guidelines_accepted INTEGER DEFAULT 1
    , personal_email TEXT, profile_photo TEXT, section TEXT DEFAULT 'A', verification_status TEXT DEFAULT 'Verified', rejection_reason TEXT, verified_by INTEGER REFERENCES users(id), verified_at DATETIME, department_id INTEGER REFERENCES departments(id));

-- [TABLE] system_settings
CREATE TABLE system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_by INTEGER REFERENCES users(id),
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [TABLE] users
CREATE TABLE "users" (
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
        , keycloak_id TEXT);

-- [INDEX] idx_student_active_assignment ON mentor_assignments
CREATE UNIQUE INDEX idx_student_active_assignment 
    ON mentor_assignments(student_id) WHERE status = 'active';

-- [INDEX] idx_users_keycloak_id ON users
CREATE UNIQUE INDEX idx_users_keycloak_id ON users(keycloak_id) WHERE keycloak_id IS NOT NULL;

