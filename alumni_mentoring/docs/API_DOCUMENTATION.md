# GPREC Alumni Mentoring Program - REST API Documentation

## 1. Authentication Endpoints (`/api/auth`)
* `POST /api/auth/login`: Authenticate student, mentor, faculty, or admin. Returns JWT token.
* `POST /api/auth/demo-login`: Instant demo login for rapid evaluation without passwords.
* `POST /api/auth/register/student`: Student registration with 8-character password enforcement.
* `POST /api/auth/register/mentor`: Alumni mentor registration requiring personal email.
* `POST /api/auth/register/faculty`: Faculty coordinator registration with department assignment.
* `POST /api/auth/forgot-password`: Initiates 6-digit OTP password reset workflow.
* `POST /api/auth/verify-reset-otp`: Validates 6-digit OTP challenge.
* `POST /api/auth/reset-password`: Finalizes password reset with 8-character minimum.
* `POST /api/auth/change-password`: Authenticated user password update.
* `POST /api/auth/upload-avatar`: Upload profile avatar image (JPEG/PNG/WebP).

## 2. Student Portal Endpoints (`/api/student`)
* `GET /api/student/dashboard`: Student stats, active mentor details, upcoming sessions.
* `GET /api/student/notification-counts`: Real-time unread notification counts.
* `POST /api/student/mark-seen`: Clears viewed notification badge.
* `POST /api/student/request-mentor`: Initiates mentorship match request.
* `POST /api/student/book-session`: Schedules mentoring session with calendar & 12-hour time picker.
* `POST /api/student/session-feedback`: Submits 1-5 star rating and session feedback.
* `POST /api/student/goals`: Creates new personal mentoring milestones.
* `GET /api/student/mentor-change-requests/current`: Current mentor reassignment status.
* `POST /api/student/request-mentor-change`: Submits request to change assigned mentor.

## 3. Alumni Mentor Portal Endpoints (`/api/mentor`)
* `GET /api/mentor/dashboard`: Mentor stats, assigned mentees, pending requests.
* `GET /api/mentor/notification-counts`: Unread student match requests & session requests.
* `POST /api/mentor/mark-seen`: Clears viewed notification badge.
* `GET /api/mentor/requests`: Lists incoming student mentoring requests.
* `POST /api/mentor/requests/:id/respond`: Accepts or declines student match request.
* `POST /api/mentor/sessions/:id/respond`: Confirms or reschedules mentoring session.
* `PUT /api/mentor/profile`: Updates professional profile, expertise, and email addresses.

## 4. Faculty Coordinator Endpoints (`/api/faculty`)
* `GET /api/faculty/dashboard`: Department statistics and pending verifications.
* `GET /api/faculty/notification-counts`: Department-isolated unread verification counts.
* `POST /api/faculty/mark-seen`: Clears viewed notification badge.
* `GET /api/faculty/students`: Department student roster.
* `POST /api/faculty/students/:id/verify`: Approves or rejects student profile (requires `verify_student_profiles`).
* `GET /api/faculty/mentor-change-requests`: Department student mentor change requests.
* `POST /api/faculty/mentor-change-requests/:id/review`: Reviews reassignment request.
* `POST /api/faculty/report-error`: Logs data discrepancy report for admin review.

## 5. Admin Portal Endpoints (`/api/admin`)
* `GET /api/admin/dashboard`: Master system analytics, active pairings, verification queues.
* `GET /api/admin/notification-counts`: Global unread notification badge counts.
* `POST /api/admin/mark-seen`: Clears viewed notification badge.
* `GET /api/admin/users`: Complete user management across all 4 roles.
* `POST /api/admin/assign-mentor`: Pairs student with approved alumni mentor.
* `GET /api/admin/permissions`: Retrieves all system and custom faculty permissions.
* `POST /api/admin/permissions`: Creates new custom faculty permission (+ New Permission feature).
* `PUT /api/admin/permissions/:id`: Edits custom permission name, description, and status.
* `PUT /api/admin/faculty/:id/permissions`: Assigns granular permissions to faculty coordinator.
* `GET /api/admin/email-notifications`: Transactional email history and retry logs.
* `POST /api/admin/email-notifications/:id/retry`: Retries failed email notification.
* `GET /api/admin/reports/institutional/pdf`: Generates comprehensive PDF report.
* `GET /api/admin/reports/students/xlsx`: Generates student directory spreadsheet.
* `GET /api/admin/reports/alumni/xlsx`: Generates alumni mentor directory spreadsheet.
