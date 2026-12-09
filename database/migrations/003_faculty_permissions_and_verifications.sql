-- ========================================================================
-- GPREC ALUMNI MENTORING PROGRAM - VERIFIED DATABASE SCHEMA
-- Extracted verbatim from sqlite_master (server/mentoring.sqlite)
-- ========================================================================

-- [TABLE] faculty_permissions
CREATE TABLE faculty_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      permission_key TEXT NOT NULL,
      granted_by INTEGER REFERENCES users(id),
      granted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(faculty_user_id, permission_key)
    );

-- [TABLE] mentor_change_requests
CREATE TABLE mentor_change_requests (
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

-- [TABLE] mentor_match_requests
CREATE TABLE mentor_match_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Rejected')),
      message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      responded_at DATETIME
    );

-- [TABLE] permission_definitions
CREATE TABLE permission_definitions (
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

-- [TABLE] student_verification_history
CREATE TABLE student_verification_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      previous_status TEXT,
      new_status TEXT NOT NULL CHECK(new_status IN ('Pending', 'Verified', 'Rejected', 'Needs Review')),
      reviewed_by INTEGER REFERENCES users(id),
      rejection_reason TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [INDEX] idx_pending_match_request ON mentor_match_requests
CREATE UNIQUE INDEX idx_pending_match_request 
    ON mentor_match_requests(student_id, mentor_id) WHERE status = 'Pending';

-- [INDEX] idx_perm_def_active ON permission_definitions
CREATE INDEX idx_perm_def_active ON permission_definitions(is_active);

-- [INDEX] idx_perm_def_key ON permission_definitions
CREATE INDEX idx_perm_def_key ON permission_definitions(permission_key);

