import express from 'express';
import { 
  db, 
  logAudit, 
  createNotification, 
  getFacultyPermissions, 
  hasFacultyPermission,
  getFacultyNotificationCounts,
  markFacultyRecordsSeen
} from '../db.js';
import { authenticateToken, requireRole, requireFacultyPermission } from '../auth.js';
import { getDepartmentReportData, exportToCSV, exportToExcel, exportToPDF } from '../services/reportingService.js';

const router = express.Router();

// All faculty routes require authentication and faculty (or admin) role
router.use(authenticateToken);
router.use(requireRole('faculty', 'admin'));

/**
 * Helper to get the authenticated faculty member's allowed department.
 * Admins can specify a department via query param, but faculty members are
 * STRICTLY bound to their own department derived from server-side session.
 */
function getScopedDepartment(req) {
  if (req.user.role === 'admin') {
    return req.query.department || req.body.department || 'Computer Science & Engineering';
  }
  return req.user.department;
}

// 1. Faculty Dashboard Overview
router.get('/dashboard', (req, res) => {
  const department = getScopedDepartment(req);
  if (!department) {
    return res.status(400).json({ error: 'No department assigned to this faculty profile.' });
  }

  const permissions = getFacultyPermissions(req.user.id);

  // Student counts in department
  const totalStudents = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE u.role = 'student' AND sp.department = ?
  `).get(department).c;

  // Active mentor assignments in department
  const activeAssignments = db.prepare(`
    SELECT COUNT(*) as c FROM mentor_assignments ma
    JOIN student_profiles sp ON ma.student_id = sp.user_id
    WHERE ma.status = 'active' AND sp.department = ?
  `).get(department).c;

  // Alumni mentors in department
  const totalMentors = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.department = ?
  `).get(department).c;

  // Pending mentor approvals in department
  const pendingApprovals = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.department = ? AND mp.approval_status = 'pending'
  `).get(department).c;

  // Error reports
  const pendingErrors = db.prepare(`
    SELECT COUNT(*) as c FROM record_error_reports
    WHERE department = ? AND status = 'pending'
  `).get(department).c;

  // Recent Department Activity
  const recentActivity = db.prepare(`
    SELECT * FROM audit_logs
    WHERE department = ?
    ORDER BY created_at DESC
    LIMIT 10
  `).all(department);

  res.json({
    faculty: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      department,
      designation: req.user.designation,
      permissions
    },
    metrics: {
      totalStudents,
      activeAssignments,
      unassignedStudents: Math.max(0, totalStudents - activeAssignments),
      totalMentors,
      pendingApprovals,
      pendingErrors
    },
    recentActivity,
    notificationCounts: getFacultyNotificationCounts(req.user.id, department)
  });
});

// Real-Time Unseen Notification Counts for Faculty Sidebar Badges
router.get('/notification-counts', (req, res) => {
  const department = getScopedDepartment(req);
  const counts = getFacultyNotificationCounts(req.user.id, department);
  res.json({ counts, totalUnseen: counts.totalUnseen });
});

// Mark Section Records as Seen (Clears Corresponding Faculty Notification Count in Database)
router.post('/notifications/mark-seen', (req, res) => {
  const department = getScopedDepartment(req);
  const { category } = req.body || {};
  const counts = markFacultyRecordsSeen(req.user.id, department, category || 'all');
  res.json({ success: true, counts, totalUnseen: counts.totalUnseen });
});

// 2. Department Students
router.get('/students', (req, res) => {
  const department = getScopedDepartment(req);
  const { search, year, status, verification_status } = req.query;

  let query = `
    SELECT u.id, u.name, u.email as college_email, u.status, u.created_at,
           sp.department, sp.student_id as roll_number, sp.academic_year, sp.section,
           sp.verification_status, sp.rejection_reason, sp.verified_at,
           sp.phone, sp.personal_email, sp.career_interests, sp.skills_to_develop, sp.mentoring_goals,
           m.id as mentor_id, m.name as mentor_name, mp.company as mentor_company,
           ma.status as mentorship_status
    FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    LEFT JOIN mentor_assignments ma ON u.id = ma.student_id AND ma.status = 'active'
    LEFT JOIN users m ON ma.mentor_id = m.id
    LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE u.role = 'student' AND sp.department = ?
  `;
  const params = [department];

  if (year && year !== 'all') {
    query += ' AND sp.academic_year = ?';
    params.push(year);
  }

  if (status === 'assigned') {
    query += " AND ma.status = 'active'";
  } else if (status === 'unassigned') {
    query += " AND (ma.status IS NULL OR ma.status != 'active')";
  }

  if (verification_status && verification_status !== 'all') {
    query += ' AND sp.verification_status = ?';
    params.push(verification_status);
  }

  if (search) {
    query += ' AND (u.name LIKE ? OR sp.student_id LIKE ? OR u.email LIKE ? OR sp.personal_email LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  // Strict Academic Year Ordering: 1st Year -> 2nd Year -> 3rd Year -> 4th Year, then Name A-Z
  query += ` ORDER BY 
    CASE 
      WHEN sp.academic_year LIKE '%1%' OR sp.academic_year LIKE '%First%' THEN 1
      WHEN sp.academic_year LIKE '%2%' OR sp.academic_year LIKE '%Second%' THEN 2
      WHEN sp.academic_year LIKE '%3%' OR sp.academic_year LIKE '%Third%' THEN 3
      WHEN sp.academic_year LIKE '%4%' OR sp.academic_year LIKE '%Fourth%' THEN 4
      ELSE 5
    END ASC,
    u.name ASC`;

  const students = db.prepare(query).all(...params);
  res.json({ students, department });
});

// 3. Department Alumni & Mentors
router.get('/mentors', (req, res) => {
  const department = getScopedDepartment(req);
  const { search, approval } = req.query;

  let query = `
    SELECT u.id, u.name, u.email as college_email, u.status, u.created_at,
           mp.department, mp.alumni_id, mp.company, mp.job_role, mp.industry, mp.graduation_year,
           mp.years_of_experience, mp.areas_of_expertise, mp.phone, mp.personal_email,
           mp.approval_status, mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.department = ?
  `;
  const params = [department];

  if (approval && approval !== 'all') {
    query += ' AND mp.approval_status = ?';
    params.push(approval);
  }

  if (search) {
    query += ' AND (u.name LIKE ? OR mp.company LIKE ? OR mp.job_role LIKE ? OR u.email LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  query += ' ORDER BY mp.years_of_experience DESC, u.name ASC';

  const mentors = db.prepare(query).all(...params);
  res.json({ mentors, department });
});

// 4. Department Mentoring Assignments
router.get('/assignments', (req, res) => {
  const department = getScopedDepartment(req);

  const assignments = db.prepare(`
    SELECT ma.id, ma.assigned_at, ma.status, ma.notes,
           s.id as student_id, s.name as student_name, sp.student_id as student_roll, sp.academic_year,
           m.id as mentor_id, m.name as mentor_name, mp.company as mentor_company, mp.job_role as mentor_role
    FROM mentor_assignments ma
    JOIN users s ON ma.student_id = s.id
    JOIN student_profiles sp ON s.id = sp.user_id
    JOIN users m ON ma.mentor_id = m.id
    JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE sp.department = ?
    ORDER BY ma.assigned_at DESC
  `).all(department);

  res.json({ assignments, department });
});

// 5. Verify / Approve Student Record (Requires 'approve_student_records')
router.post('/verify-student', requireFacultyPermission('approve_student_records'), (req, res) => {
  const studentId = req.body.studentId || req.body.student_id;
  const decision = req.body.decision || req.body.status || 'Verified';
  const rejection_reason = req.body.rejection_reason || req.body.reason || '';
  const notes = req.body.notes || '';
  const department = getScopedDepartment(req);

  if (!studentId) {
    return res.status(400).json({ error: 'Please specify the student to verify.' });
  }

  const student = db.prepare(`
    SELECT u.id, u.name, sp.department, sp.verification_status 
    FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE u.id = ? AND u.role = 'student'
  `).get(studentId);

  if (!student) {
    return res.status(404).json({ error: 'Student record not found.' });
  }

  // Cross-department access prevention
  if (req.user.role !== 'admin' && student.department !== department) {
    return res.status(403).json({ error: 'Cross-department violation: You can only verify students in your assigned department.' });
  }

  // Normalize verification status: 'Verified' | 'Needs Review' | 'Rejected' | 'Pending'
  let finalStatus = 'Verified';
  let userStatus = 'active';

  const decNorm = String(decision).toLowerCase().trim();
  if (decNorm.includes('reject')) {
    finalStatus = 'Rejected';
    userStatus = 'rejected';
  } else if (decNorm.includes('review')) {
    finalStatus = 'Needs Review';
    userStatus = 'pending';
  } else if (decNorm.includes('pend')) {
    finalStatus = 'Pending';
    userStatus = 'pending';
  } else {
    finalStatus = 'Verified';
    userStatus = 'active';
  }

  // Enforce mandatory rejection reason
  if (finalStatus === 'Rejected' && (!rejection_reason || !rejection_reason.trim())) {
    return res.status(400).json({ error: 'Rejection reason is mandatory when rejecting a student record.' });
  }

  const prevStatus = student.verification_status || 'Pending';

  // Update student profile
  db.prepare(`
    UPDATE student_profiles 
    SET verification_status = ?,
        rejection_reason = ?,
        verified_by = ?,
        verified_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(
    finalStatus,
    finalStatus === 'Rejected' ? rejection_reason.trim() : null,
    req.user.id,
    studentId
  );

  // Update user account status
  db.prepare('UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(userStatus, studentId);

  // Audit history record in student_verification_history
  db.prepare(`
    INSERT INTO student_verification_history (student_id, previous_status, new_status, reviewed_by, rejection_reason, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    studentId,
    prevStatus,
    finalStatus,
    req.user.id,
    finalStatus === 'Rejected' ? rejection_reason.trim() : null,
    notes ? notes.trim() : `Status updated to ${finalStatus} by faculty ${req.user.name}`
  );

  logAudit(
    req.user.id,
    'FACULTY_STUDENT_VERIFICATION',
    'student',
    studentId,
    `Faculty ${req.user.name} marked student ${student.name} as ${finalStatus}.${finalStatus === 'Rejected' ? ` Reason: ${rejection_reason.trim()}` : ''} Notes: ${notes || 'None'}`,
    department
  );

  const notifMsg = finalStatus === 'Verified'
    ? `Your student enrollment has been officially verified by faculty coordinator ${req.user.name}. You may now connect with alumni mentors.`
    : finalStatus === 'Needs Review'
    ? `Your student profile requires review: ${notes || 'Please verify your registered details.'}`
    : `Your student enrollment verification was not approved. Reason: ${rejection_reason.trim()}.`;

  createNotification(studentId, 'Student Verification Status Update', notifMsg);

  res.json({
    message: `Student enrollment successfully updated to "${finalStatus}".`,
    studentId,
    verification_status: finalStatus,
    user_status: userStatus
  });
});

// 5b. Get Student Verification History (Requires department match)
router.get('/students/:studentId/verification-history', (req, res) => {
  const studentId = req.params.studentId;
  const department = getScopedDepartment(req);

  const student = db.prepare(`
    SELECT u.id, u.name, sp.department, sp.verification_status, sp.rejection_reason
    FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE u.id = ? AND u.role = 'student'
  `).get(studentId);

  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  if (req.user.role !== 'admin' && student.department !== department) {
    return res.status(403).json({ error: 'Cross-department violation: You can only view records in your assigned department.' });
  }

  const history = db.prepare(`
    SELECT svh.*, u.name as reviewer_name, u.role as reviewer_role
    FROM student_verification_history svh
    LEFT JOIN users u ON svh.reviewed_by = u.id
    WHERE svh.student_id = ?
    ORDER BY svh.created_at DESC
  `).all(studentId);

  res.json({ history, student });
});

// 6. Verify / Approve Alumni Mentor Record (Requires 'approve_alumni_records')
router.post('/verify-alumni', requireFacultyPermission('approve_alumni_records'), (req, res) => {
  const mentorId = req.body.mentorId || req.body.mentor_id;
  const decision = req.body.decision || req.body.status || 'approve';
  const notes = req.body.notes;
  const department = getScopedDepartment(req);

  if (!mentorId) {
    return res.status(400).json({ error: 'Please specify the mentor to verify.' });
  }

  const mentor = db.prepare(`
    SELECT u.id, u.name, mp.department FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.id = ? AND u.role = 'mentor'
  `).get(mentorId);

  if (!mentor) {
    return res.status(404).json({ error: 'Mentor record not found.' });
  }

  // Cross-department access prevention
  if (req.user.role !== 'admin' && mentor.department !== department) {
    return res.status(403).json({ error: 'Cross-department violation: You can only verify alumni mentors from your assigned department.' });
  }

  const newStatus = (decision === 'approve' || decision === 'approved') ? 'approved' : 'rejected';
  db.prepare('UPDATE mentor_profiles SET approval_status = ?, approved_at = CURRENT_TIMESTAMP WHERE user_id = ?').run(newStatus, mentorId);

  logAudit(
    req.user.id,
    'FACULTY_ALUMNI_VERIFICATION',
    'mentor',
    mentorId,
    `Faculty ${req.user.name} reviewed alumni mentor ${mentor.name} (Status: ${newStatus}). Notes: ${notes || 'Credentials verified against departmental records.'}`,
    department
  );

  createNotification(mentorId, 'Alumni Mentoring Verification', `Your alumni mentoring profile has been reviewed and marked as ${newStatus} by ${req.user.name}.`);

  res.json({ message: `Alumni mentor successfully marked as ${newStatus}.` });
});

// 7. Record Error Reporting (Requires 'report_record_errors' or general faculty access)
router.get('/error-reports', (req, res) => {
  const department = getScopedDepartment(req);
  const reports = db.prepare(`
    SELECT re.*, u.name as reporter_name
    FROM record_error_reports re
    LEFT JOIN users u ON re.reported_by = u.id
    WHERE re.department = ?
    ORDER BY re.created_at DESC
  `).all(department);

  res.json({ reports, department });
});

router.post('/error-reports', requireFacultyPermission('report_record_errors'), (req, res) => {
  const department = getScopedDepartment(req);
  const recordType = req.body.recordType || req.body.record_type;
  const recordId = req.body.recordId || req.body.record_id;
  const issueCategory = req.body.issueCategory || req.body.issue_category;
  const description = req.body.description;

  if (!recordType || !issueCategory || !description) {
    return res.status(400).json({ error: 'Please provide record type, issue category, and description.' });
  }

  const result = db.prepare(`
    INSERT INTO record_error_reports (reported_by, department, record_type, record_id, issue_category, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.user.id, department, recordType, recordId || null, issueCategory, description.trim());

  logAudit(
    req.user.id,
    'DATA_ERROR_REPORTED',
    recordType,
    recordId || null,
    `Faculty ${req.user.name} reported data issue (${issueCategory}): ${description.slice(0, 100)}...`,
    department
  );

  res.status(201).json({
    message: 'Data error report submitted successfully. Administrator will review.',
    reportId: result.lastInsertRowid
  });
});

// 8. Department Reports & Analytics (Requires 'view_department_reports')
router.get('/reports', requireFacultyPermission('view_department_reports'), (req, res) => {
  const department = getScopedDepartment(req);
  const reportData = getDepartmentReportData(department);
  res.json({ report: reportData });
});

// 9. Department Reports Export (Requires 'export_department_reports')
router.get('/reports/export', requireFacultyPermission('export_department_reports'), async (req, res) => {
  const department = getScopedDepartment(req);
  const format = (req.query.format || 'pdf').toLowerCase();
  const reportData = getDepartmentReportData(department);

  const safeDeptFilename = department.replace(/[^a-zA-Z0-9]/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);

  logAudit(
    req.user.id,
    'DEPARTMENT_REPORT_EXPORTED',
    'department_report',
    null,
    `Faculty ${req.user.name} exported department report in ${format.toUpperCase()} format.`,
    department
  );

  if (format === 'csv') {
    const csvData = exportToCSV(reportData, false);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_${safeDeptFilename}_Mentoring_Report_${dateStr}.csv"`);
    return res.send(csvData);
  }

  if (format === 'excel' || format === 'xlsx') {
    const excelBuffer = await exportToExcel(reportData, false);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_${safeDeptFilename}_Mentoring_Report_${dateStr}.xlsx"`);
    return res.send(excelBuffer);
  }

  // Default: PDF
  const pdfBuffer = await exportToPDF(reportData, false);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="GPREC_${safeDeptFilename}_Mentoring_Report_${dateStr}.pdf"`);
  return res.send(pdfBuffer);
});

// 8. MENTOR CHANGE REQUESTS (DEPARTMENT-SCOPED) (FEATURE 4)
router.get('/mentor-change-requests', (req, res) => {
  const department = getScopedDepartment(req);
  if (!department) {
    return res.status(400).json({ error: 'No department assigned to this faculty profile.' });
  }

  try {
    const requests = db.prepare(`
      SELECT mcr.*,
             s.name as student_name, s.email as student_email,
             sp.student_id as student_roll, sp.student_id as student_college_id,
             sp.department as department, sp.department as student_department,
             sp.academic_year as student_academic_year,
             m.name as mentor_name, m.name as current_mentor_name,
             m.email as current_mentor_email,
             mp.company as mentor_company, mp.company as current_mentor_company,
             mp.job_role as mentor_job_role, mp.job_role as current_mentor_job_role,
             rev.name as reviewer_name
      FROM mentor_change_requests mcr
      JOIN users s ON mcr.student_id = s.id
      JOIN student_profiles sp ON s.id = sp.user_id
      JOIN users m ON mcr.current_mentor_id = m.id
      LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
      LEFT JOIN users rev ON mcr.reviewed_by = rev.id
      WHERE sp.department = ? OR sp.department_id = (SELECT id FROM departments WHERE name = ? COLLATE NOCASE)
      ORDER BY 
        CASE mcr.status WHEN 'Pending' THEN 1 ELSE 2 END,
        mcr.created_at DESC
    `).all(department, department);

    res.json({ requests, changeRequests: requests });
  } catch (err) {
    console.error('Failed to load faculty mentor change requests:', err);
    res.status(500).json({ error: 'Failed to load requests' });
  }
});

router.put('/mentor-change-requests/:id/respond', (req, res) => {
  const facultyId = req.user.id;
  const requestId = req.params.id;
  const department = getScopedDepartment(req);
  const { action, reviewer_comments } = req.body;

  if (!department) {
    return res.status(400).json({ error: 'No department assigned to this faculty profile.' });
  }

  const cleanAction = action ? action.trim().toLowerCase() : '';
  if (!['approve', 'approved', 'reject', 'rejected'].includes(cleanAction)) {
    return res.status(400).json({ error: 'Action must be either "approve" or "reject".' });
  }
  const isApprove = cleanAction.startsWith('approve');
  const comments = (reviewer_comments || req.body.response_notes || '').trim();

  const request = db.prepare(`
    SELECT mcr.*, sp.department as student_dept
    FROM mentor_change_requests mcr
    JOIN student_profiles sp ON mcr.student_id = sp.user_id
    WHERE mcr.id = ?
  `).get(requestId);

  if (!request) {
    return res.status(404).json({ error: 'Mentor change request not found.' });
  }

  // Strict department isolation: Faculty can only review their department's students
  if (request.student_dept.toLowerCase() !== department.toLowerCase()) {
    return res.status(403).json({ error: `Unauthorized: You can only review mentor change requests for your department (${department}).` });
  }

  if (request.status !== 'Pending') {
    return res.status(400).json({ error: `Request has already been ${request.status.toLowerCase()}.` });
  }

  try {
    db.exec('BEGIN TRANSACTION;');

    if (isApprove) {
      const activeAssignment = db.prepare(`
        SELECT * FROM mentor_assignments 
        WHERE student_id = ? AND status = 'active'
      `).get(request.student_id);

      if (activeAssignment) {
        db.prepare(`
          UPDATE mentor_assignments 
          SET status = 'completed', notes = 'Assignment safely closed upon approved mentor-change request by Faculty' 
          WHERE id = ?
        `).run(activeAssignment.id);
      }

      db.prepare(`
        UPDATE mentor_change_requests 
        SET status = 'Approved', reviewed_by = ?, reviewer_comments = ?, responded_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(facultyId, comments || `Approved by Faculty Coordinator (${req.user.name})`, requestId);

      createNotification(
        request.student_id,
        'Mentor Change Request Approved',
        `Your request for a mentor change has been approved by your Faculty Coordinator (${req.user.name}). Your previous assignment has been safely closed, and you are now free to explore the alumni directory and request a new mentor.`,
        'success'
      );

      logAudit(facultyId, 'FACULTY_MENTOR_CHANGE_APPROVED', 'mentor_change_request', requestId, `Faculty ${req.user.name} approved mentor change request #${requestId} for student ID ${request.student_id}.`, department);
    } else {
      db.prepare(`
        UPDATE mentor_change_requests 
        SET status = 'Rejected', reviewed_by = ?, reviewer_comments = ?, responded_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(facultyId, comments || `Declined by Faculty Coordinator (${req.user.name})`, requestId);

      createNotification(
        request.student_id,
        'Mentor Change Request Update',
        `Your request for a mentor change was reviewed by your Faculty Coordinator (${req.user.name}) and could not be approved at this time. Notes: ${comments || 'Please contact your coordinator directly.'}`,
        'info'
      );

      logAudit(facultyId, 'FACULTY_MENTOR_CHANGE_REJECTED', 'mentor_change_request', requestId, `Faculty ${req.user.name} rejected mentor change request #${requestId} for student ID ${request.student_id}.`, department);
    }

    db.exec('COMMIT;');

    res.json({ message: `Mentor change request #${requestId} has been ${action === 'approve' ? 'approved' : 'rejected'}.` });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Failed to respond to mentor change request:', err);
    res.status(500).json({ error: 'Failed to process request.' });
  }
});

export default router;
