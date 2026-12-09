-- ========================================================================
-- GPREC ALUMNI MENTORING PROGRAM - VERIFIED DATABASE SCHEMA
-- Extracted verbatim from sqlite_master (server/mentoring.sqlite)
-- ========================================================================

-- [TABLE] admin_seen_records
CREATE TABLE admin_seen_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      record_id INTEGER NOT NULL,
      seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(category, record_id)
    );

-- [TABLE] auth_tokens
CREATE TABLE auth_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('password_reset', 'email_verification')),
      expires_at DATETIME NOT NULL,
      used_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

-- [TABLE] email_notifications
CREATE TABLE email_notifications (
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

-- [TABLE] notifications
CREATE TABLE notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    , category TEXT DEFAULT NULL);

-- [TABLE] password_reset_otps
CREATE TABLE password_reset_otps (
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

-- [TABLE] user_seen_records
CREATE TABLE user_seen_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      record_id INTEGER NOT NULL,
      seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, category, record_id)
    );

-- [INDEX] idx_admin_seen_cat_rec ON admin_seen_records
CREATE INDEX idx_admin_seen_cat_rec ON admin_seen_records(category, record_id);

-- [INDEX] idx_auth_tokens_hash ON auth_tokens
CREATE INDEX idx_auth_tokens_hash ON auth_tokens(token_hash, type);

-- [INDEX] idx_email_notifications_recipient ON email_notifications
CREATE INDEX idx_email_notifications_recipient 
  ON email_notifications(recipient_email);

-- [INDEX] idx_email_notifications_req_type ON email_notifications
CREATE UNIQUE INDEX idx_email_notifications_req_type 
  ON email_notifications(request_id, notification_type);

-- [INDEX] idx_email_notifications_status ON email_notifications
CREATE INDEX idx_email_notifications_status 
  ON email_notifications(status);

-- [INDEX] idx_reset_otps_user ON password_reset_otps
CREATE INDEX idx_reset_otps_user ON password_reset_otps(user_id, is_consumed);

-- [INDEX] idx_reset_token_hash ON password_reset_otps
CREATE INDEX idx_reset_token_hash ON password_reset_otps(reset_token_hash);

-- [INDEX] idx_user_seen_cat_rec ON user_seen_records
CREATE INDEX idx_user_seen_cat_rec ON user_seen_records(user_id, category, record_id);

