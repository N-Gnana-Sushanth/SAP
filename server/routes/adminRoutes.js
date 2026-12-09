import express from 'express';
import { 
  db, 
  logAudit, 
  createNotification, 
  getSetting, 
  setSetting, 
  getFacultyPermissions, 
  setFacultyPermissions,
  getAllPermissionDefinitions,
  getPermissionDefinitionById,
  getPermissionDefinitionByKey,
  createPermissionDefinition,
  updatePermissionDefinition,
  togglePermissionStatus,
  deletePermissionDefinition,
  getAdminNotificationCounts,
  markAdminRecordsSeen
} from '../db.js';
import { authenticateToken, requireRole, hashPassword } from '../auth.js';
import { retryNotification } from '../services/emailService.js';
import {
  getOverallReportData,
  getDepartmentReportData,
  exportToCSV,
  exportToExcel,
  exportToPDF,
  getStudentDirectoryData,
  exportStudentDirectoryToCSV,
  exportStudentDirectoryToExcel,
  exportStudentDirectoryToPDF,
  getAlumniDirectoryData,
  exportAlumniDirectoryToCSV,
  exportAlumniDirectoryToExcel,
  exportAlumniDirectoryToPDF
} from '../services/reportingService.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('admin'));

// 1. Administrative Statistics & Dashboard
router.get('/dashboard', (req, res) => {
  // Statistics computed strictly from live database records
  const totalStudents = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get().count;
  const totalMentors = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'mentor'").get().count;
  const pendingApprovals = db.prepare("SELECT COUNT(*) as count FROM mentor_profiles WHERE approval_status = 'pending'").get().count;
  const activeAssignments = db.prepare("SELECT COUNT(*) as count FROM mentor_assignments WHERE status = 'active'").get().count;
  
  // Unassigned students = students without active assignment
  const unassignedStudents = db.prepare(`
    SELECT COUNT(*) as count FROM users u
    WHERE u.role = 'student' 
      AND u.id NOT IN (SELECT student_id FROM mentor_assignments WHERE status = 'active')
  `).get().count;

  const upcomingSessions = db.prepare("SELECT COUNT(*) as count FROM mentoring_sessions WHERE status IN ('Accepted', 'Requested') AND session_date >= date('now')").get().count;
  const completedSessions = db.prepare("SELECT COUNT(*) as count FROM mentoring_sessions WHERE status = 'Completed'").get().count;

  const feedbackStats = db.prepare(`
    SELECT COUNT(*) as total_feedback, 
           ROUND(AVG(rating), 1) as avg_rating 
    FROM session_feedback
  `).get();

  const auditLogs = db.prepare(`
    SELECT al.*, u.name as admin_name 
    FROM audit_logs al
    LEFT JOIN users u ON al.admin_id = u.id
    ORDER BY al.created_at DESC 
    LIMIT 10
  `).all();

  const pendingMentorsList = db.prepare(`
    SELECT u.id, u.name, u.email, u.created_at,
           mp.company, mp.job_role, mp.department, mp.graduation_year,
           mp.years_of_experience, mp.areas_of_expertise, mp.bio
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE mp.approval_status = 'pending'
    ORDER BY u.created_at ASC
  `).all();

  const unassignedStudentsList = db.prepare(`
    SELECT u.id, u.name, u.email, sp.student_id, sp.department, sp.academic_year,
           sp.career_interests, sp.skills_to_develop, sp.preferred_meeting_mode
    FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE u.role = 'student'
      AND u.id NOT IN (SELECT student_id FROM mentor_assignments WHERE status = 'active')
    ORDER BY u.id ASC
  `).all();

  res.json({
    metrics: {
      total_students: totalStudents,
      total_mentors: totalMentors,
      pending_mentor_approvals: pendingApprovals,
      active_assignments: activeAssignments,
      unassigned_students: unassignedStudents,
      upcoming_sessions: upcomingSessions,
      completed_sessions: completedSessions,
      total_feedback: feedbackStats.total_feedback || 0,
      average_rating: feedbackStats.avg_rating || 5.0
    },
    auditLogs,
    pendingMentors: pendingMentorsList,
    unassignedStudents: unassignedStudentsList,
    notificationCounts: getAdminNotificationCounts()
  });
});

// Real-Time Unseen Notification Counts for Admin Sidebar Badges
router.get('/notification-counts', (req, res) => {
  const counts = getAdminNotificationCounts();
  res.json({ counts, totalUnseen: counts.totalUnseen });
});

// Mark Section Records as Seen (Clears Corresponding Notification Count in Database)
router.post('/notifications/mark-seen', (req, res) => {
  const { category } = req.body || {};
  const counts = markAdminRecordsSeen(category || 'all');
  res.json({ success: true, counts, totalUnseen: counts.totalUnseen });
});

// 2. Mentors List with Capacity & Assignment Status
router.get('/mentors', (req, res) => {
  const mentors = db.prepare(`
    SELECT u.id, u.name, u.email as college_email, u.email, u.status as user_status, u.created_at,
           mp.personal_email, mp.professional_email, mp.phone,
           mp.alumni_id, mp.graduation_year, mp.department, mp.company, mp.job_role,
           mp.industry, mp.years_of_experience, mp.areas_of_expertise,
           mp.preferred_mentoring_topics, mp.preferred_student_department,
           mp.preferred_meeting_mode, mp.preferred_language, mp.max_mentees,
           mp.availability_schedule, mp.bio, mp.approval_status, mp.approved_at,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor'
    ORDER BY mp.approval_status ASC, u.id ASC
  `).all();

  res.json({ mentors });
});

// 3. Approve or Reject Mentor Registration
router.put('/mentors/:id/approval', (req, res) => {
  const adminId = req.user.id;
  const mentorId = req.params.id;
  const { decision } = req.body; // 'approved' | 'rejected'

  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: "Decision must be 'approved' or 'rejected'." });
  }

  const mentor = db.prepare("SELECT u.id, u.name, u.email FROM users u WHERE u.id = ? AND u.role = 'mentor'").get(mentorId);
  if (!mentor) {
    return res.status(404).json({ error: 'Mentor not found.' });
  }

  const newStatus = decision === 'approved' ? 'active' : 'rejected';
  db.prepare(`
    UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).run(newStatus, mentorId);

  db.prepare(`
    UPDATE mentor_profiles 
    SET approval_status = ?, approved_at = ?
    WHERE user_id = ?
  `).run(decision, decision === 'approved' ? new Date().toISOString() : null, mentorId);

  logAudit(
    adminId,
    decision === 'approved' ? 'MENTOR_APPROVED' : 'MENTOR_REJECTED',
    'mentor',
    mentorId,
    `Administrator ${decision} alumni mentor registration for ${mentor.name} (${mentor.email}).`
  );

  createNotification(
    mentorId,
    decision === 'approved' ? 'Mentor Account Approved!' : 'Mentor Registration Update',
    decision === 'approved'
      ? 'Congratulations! Your alumni mentor registration has been approved by the college administrator. You are now eligible to guide student mentees.'
      : 'Thank you for your interest. Regrettably, your mentor application could not be approved at this time. Please contact the administrator for details.',
    decision === 'approved' ? 'success' : 'warning'
  );

  res.json({ message: `Mentor application has been ${decision}.` });
});

// 4. Students Directory with Current Assignment Info
router.get('/students', (req, res) => {
  const students = db.prepare(`
    SELECT u.id, u.name, u.email as college_email, u.email, u.status, u.created_at,
           sp.student_id, sp.department, sp.academic_year, sp.section,
           sp.verification_status, sp.rejection_reason, sp.verified_at,
           sp.phone, sp.personal_email,
           sp.career_interests, sp.skills_to_develop, sp.mentoring_goals,
           sp.preferred_language, sp.preferred_meeting_mode,
           ma.id as assignment_id, ma.assigned_at, ma.notes as assignment_notes,
           m.id as mentor_id, m.name as mentor_name, m.email as mentor_email,
           mp.company as mentor_company, mp.job_role as mentor_job_role
    FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    LEFT JOIN mentor_assignments ma ON u.id = ma.student_id AND ma.status = 'active'
    LEFT JOIN users m ON ma.mentor_id = m.id
    LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE u.role = 'student'
    ORDER BY 
      CASE 
        WHEN sp.academic_year LIKE '%1%' OR sp.academic_year LIKE '%First%' THEN 1
        WHEN sp.academic_year LIKE '%2%' OR sp.academic_year LIKE '%Second%' THEN 2
        WHEN sp.academic_year LIKE '%3%' OR sp.academic_year LIKE '%Third%' THEN 3
        WHEN sp.academic_year LIKE '%4%' OR sp.academic_year LIKE '%Fourth%' THEN 4
        ELSE 5
      END ASC,
      u.name ASC
  `).all();

  res.json({ students });
});

// 5. Individual Alumni Mentoring Capacity Management
router.put('/mentors/:id/capacity', (req, res) => {
  const adminId = req.user.id;
  const mentorId = req.params.id;
  const { max_mentees } = req.body;

  const capacity = parseInt(max_mentees, 10);
  if (isNaN(capacity) || capacity < 1) {
    return res.status(400).json({ error: 'Capacity must be a positive integer greater than zero.' });
  }

  const mentor = db.prepare(`
    SELECT u.id, u.name, u.email, mp.department, mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.id = ? AND u.role = 'mentor'
  `).get(mentorId);

  if (!mentor) {
    return res.status(404).json({ error: 'Mentor not found.' });
  }

  const prevCapacity = mentor.max_mentees || 3;
  db.prepare('UPDATE mentor_profiles SET max_mentees = ? WHERE user_id = ?').run(capacity, mentorId);

  logAudit(
    adminId,
    'MENTOR_CAPACITY_UPDATED',
    'mentor',
    mentorId,
    `Admin updated individual mentoring capacity for ${mentor.name} (${mentor.email}) from ${prevCapacity} to ${capacity}. Active mentees: ${mentor.active_mentees}.`,
    mentor.department
  );

  const isOverCapacity = mentor.active_mentees > capacity;
  const availableSlots = Math.max(0, capacity - mentor.active_mentees);

  res.json({
    message: `Mentoring capacity for ${mentor.name} updated to ${capacity}.`,
    mentor_id: mentorId,
    capacity,
    max_mentees: capacity,
    active_mentees: mentor.active_mentees,
    available_slots: availableSlots,
    is_over_capacity: isOverCapacity
  });
});

// 5b. Safe User Account Deactivation / Suspension (Two-Step Confirmation)
const handleDeactivateUser = (req, res) => {
  const adminId = req.user.id;
  const userId = req.params.id;
  const { reason } = req.body || {};

  if (parseInt(userId, 10) === adminId) {
    return res.status(400).json({ error: 'Cannot deactivate your own administrator account.' });
  }

  const user = db.prepare('SELECT id, name, email, role, status FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }

  // Safe deactivation: set status = 'suspended', preserving assignments, history, and feedback records
  db.prepare("UPDATE users SET status = 'suspended', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(userId);

  logAudit(
    adminId,
    'USER_ACCOUNT_DEACTIVATED',
    user.role,
    userId,
    `Admin safely deactivated ${user.role} account for ${user.name} (${user.email}). Status set to suspended. Reason: ${reason || 'Administrative account removal'}. All historical records and assignments preserved.`
  );

  res.json({
    message: `Account for ${user.name} (${user.role}) has been safely deactivated. Historical records and assignments are preserved.`,
    user_id: userId,
    status: 'suspended'
  });
};

router.delete('/users/:id', handleDeactivateUser);
router.post('/users/:id/suspend', handleDeactivateUser);

router.post('/users/:id/reactivate', (req, res) => {
  const adminId = req.user.id;
  const userId = req.params.id;

  const user = db.prepare('SELECT id, name, role FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }

  db.prepare("UPDATE users SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(userId);

  logAudit(
    adminId,
    'USER_ACCOUNT_REACTIVATED',
    user.role,
    userId,
    `Admin reactivated ${user.role} account for ${user.name}.`
  );

  res.json({ message: `Account for ${user.name} reactivated successfully.`, user_id: userId, status: 'active' });
});

// 6. Assign Mentor to Student (Clean Manual Assignment)
router.post('/assign', (req, res) => {
  const adminId = req.user.id;
  const { student_id, mentor_id, notes } = req.body;

  if (!student_id || !mentor_id) {
    return res.status(400).json({ error: 'Please specify both student and mentor.' });
  }

  // 1. Verify Student exists and role is student
  const student = db.prepare("SELECT u.id, u.name, u.email FROM users u WHERE u.id = ? AND u.role = 'student'").get(student_id);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  // Enforce Student Verification Rule: Only Verified students can be assigned to a mentor
  const studentProfile = db.prepare('SELECT verification_status FROM student_profiles WHERE user_id = ?').get(student_id);
  if (!studentProfile || studentProfile.verification_status !== 'Verified') {
    return res.status(400).json({
      error: `Cannot assign mentor: Student account verification status is "${studentProfile ? studentProfile.verification_status : 'Unverified'}". Only faculty-verified students are eligible for mentorship assignment.`
    });
  }

  // 2. Check if student already has an active primary mentor
  const existingActive = db.prepare("SELECT * FROM mentor_assignments WHERE student_id = ? AND status = 'active'").get(student_id);
  if (existingActive) {
    return res.status(409).json({ 
      error: 'Student already has an active assigned primary mentor. Please reassign or unassign first.' 
    });
  }

  // 3. Verify Mentor exists, is approved, and active
  const mentor = db.prepare(`
    SELECT u.id, u.name, u.email, mp.max_mentees, mp.approval_status
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.id = ? AND u.role = 'mentor' AND u.status = 'active'
  `).get(mentor_id);

  if (!mentor) {
    return res.status(404).json({ error: 'Mentor not found or account is not active.' });
  }

  if (mentor.approval_status !== 'approved') {
    return res.status(400).json({ 
      error: 'Cannot assign student: Only approved and active alumni mentors can receive student assignments.' 
    });
  }

  // 4. Enforce Mentor Capacity (Individual mentor capacity)
  const currentAssignedCount = db.prepare("SELECT COUNT(*) as count FROM mentor_assignments WHERE mentor_id = ? AND status = 'active'").get(mentor_id).count;
  const maxCapacity = mentor.max_mentees || 3;

  if (currentAssignedCount >= maxCapacity) {
    return res.status(400).json({ 
      error: `Mentor capacity exceeded. This mentor already has ${currentAssignedCount} active mentees (limit is ${maxCapacity}).` 
    });
  }

  // 5. Execute Assignment
  try {
    const result = db.prepare(`
      INSERT INTO mentor_assignments (student_id, mentor_id, assigned_by, status, notes)
      VALUES (?, ?, ?, 'active', ?)
    `).run(student_id, mentor_id, adminId, notes || 'Assigned by administrator');

    logAudit(
      adminId,
      'MENTOR_ASSIGNED',
      'assignment',
      result.lastInsertRowid,
      `Assigned student ${student.name} (#${student_id}) to mentor ${mentor.name} (#${mentor_id}). Capacity: ${currentAssignedCount + 1}/${maxCapacity}.`
    );

    createNotification(
      student_id,
      'Alumni Mentor Assigned!',
      `You have been matched with ${mentor.name}. You can now view their background and schedule mentoring sessions.`,
      'success'
    );

    res.status(201).json({
      message: `Successfully assigned student ${student.name} to mentor ${mentor.name}.`,
      assignment_id: result.lastInsertRowid
    });
  } catch (err) {
    console.error('Assignment error:', err);
    res.status(500).json({ error: 'Failed to assign mentor. Please try again.' });
  }
});

// 7. Reassign Student (Retains history)
router.post('/reassign', (req, res) => {
  const adminId = req.user.id;
  const { student_id, new_mentor_id, notes } = req.body;

  if (!student_id || !new_mentor_id) {
    return res.status(400).json({ error: 'Please specify student and new mentor.' });
  }

  // Check new mentor capacity
  const mentor = db.prepare(`
    SELECT u.id, u.name, mp.max_mentees, mp.approval_status
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.id = ? AND u.role = 'mentor'
  `).get(new_mentor_id);

  if (!mentor || mentor.approval_status !== 'approved') {
    return res.status(400).json({ error: 'Selected new mentor is not approved or active.' });
  }

  const currentCount = db.prepare("SELECT COUNT(*) as count FROM mentor_assignments WHERE mentor_id = ? AND status = 'active'").get(new_mentor_id).count;
  if (currentCount >= (mentor.max_mentees || 3)) {
    return res.status(400).json({ error: `Selected mentor is at full capacity (${currentCount}/${mentor.max_mentees || 3}).` });
  }

  // Terminate existing active assignment (preserves history!)
  db.prepare(`
    UPDATE mentor_assignments 
    SET status = 'reassigned' 
    WHERE student_id = ? AND status = 'active'
  `).run(student_id);

  // Insert new active assignment
  const result = db.prepare(`
    INSERT INTO mentor_assignments (student_id, mentor_id, assigned_by, status, notes)
    VALUES (?, ?, ?, 'active', ?)
  `).run(student_id, new_mentor_id, adminId, notes || 'Reassigned by administrator');

  logAudit(
    adminId,
    'MENTOR_REASSIGNED',
    'assignment',
    result.lastInsertRowid,
    `Reassigned student #${student_id} to new mentor ${mentor.name} (#${new_mentor_id}).`
  );

  createNotification(student_id, 'Primary Mentor Updated', `Your primary mentor assignment was updated to ${mentor.name}.`, 'info');
  createNotification(new_mentor_id, 'New Student Assigned', `You have been assigned a new student mentee by the administrator.`, 'info');

  res.json({ message: 'Student reassigned successfully.' });
});

// 8. Unassign Student
router.post('/unassign', (req, res) => {
  const adminId = req.user.id;
  const { student_id, reason } = req.body;

  if (!student_id) {
    return res.status(400).json({ error: 'Please specify student.' });
  }

  db.prepare(`
    UPDATE mentor_assignments 
    SET status = 'terminated', notes = ?
    WHERE student_id = ? AND status = 'active'
  `).run(reason || 'Unassigned by administrator', student_id);

  logAudit(adminId, 'MENTOR_UNASSIGNED', 'assignment', student_id, `Terminated active mentor assignment for student #${student_id}.`);
  createNotification(student_id, 'Mentor Assignment Pending', 'Your mentor assignment has been reset. The administrator will match you with an appropriate mentor shortly.', 'warning');

  res.json({ message: 'Student unassigned successfully. Status is now pending.' });
});

// 9. All Mentoring Sessions (College-Wide)
router.get('/sessions', (req, res) => {
  const { status } = req.query;
  let query = `
    SELECT s.*, 
           stu.name as student_name, stu.email as student_email,
           men.name as mentor_name, men.email as mentor_email,
           sf.rating as feedback_rating, sf.feedback_text
    FROM mentoring_sessions s
    JOIN users stu ON s.student_id = stu.id
    JOIN users men ON s.mentor_id = men.id
    LEFT JOIN session_feedback sf ON s.id = sf.session_id
  `;

  const params = [];
  if (status && status !== 'all') {
    query += ' WHERE s.status = ?';
    params.push(status);
  }
  query += ' ORDER BY s.session_date DESC, s.start_time DESC';

  const sessions = db.prepare(query).all(...params);
  res.json({ sessions });
});

// 10. College-Wide Announcements
router.post('/announcements', (req, res) => {
  const adminId = req.user.id;
  const { title, content, target_audience } = req.body;

  if (!title || !content) {
    return res.status(400).json({ error: 'Please provide announcement title and content.' });
  }

  const result = db.prepare(`
    INSERT INTO announcements (title, content, target_audience, created_by)
    VALUES (?, ?, ?, ?)
  `).run(title.trim(), content.trim(), target_audience || 'all', adminId);

  logAudit(adminId, 'ANNOUNCEMENT_PUBLISHED', 'announcement', result.lastInsertRowid, `Published announcement: "${title}" to ${target_audience || 'all'}.`);

  res.status(201).json({ message: 'Announcement published successfully!' });
});

// 11. View All Feedback
router.get('/feedback', (req, res) => {
  const feedbackList = db.prepare(`
    SELECT sf.*, 
           stu.name as student_name, 
           men.name as mentor_name,
           s.session_topic, s.session_date
    FROM session_feedback sf
    JOIN users stu ON sf.student_id = stu.id
    JOIN users men ON sf.mentor_id = men.id
    JOIN mentoring_sessions s ON sf.session_id = s.id
    ORDER BY sf.created_at DESC
  `).all();

  res.json({ feedback: feedbackList });
});

// 12. View Audit Logs
router.get('/audit-logs', (req, res) => {
  const logs = db.prepare(`
    SELECT al.*, u.name as admin_name, u.email as admin_email
    FROM audit_logs al
    LEFT JOIN users u ON al.admin_id = u.id
    ORDER BY al.created_at DESC 
    LIMIT 100
  `).all();

  res.json({ logs });
});

// 13. Create College Event
router.post('/events', (req, res) => {
  const adminId = req.user.id;
  const { title, description, date, time, location, speaker, speaker_role, category } = req.body;

  if (!title || !date || !time || !location || !speaker) {
    return res.status(400).json({ error: 'Please fill in all mandatory event fields.' });
  }

  // Validate that if time has a range, end time is later than start time
  if (time && time.includes('-')) {
    const [st, et] = time.split('-').map(s => s.trim());
    const parse12HourToMinutes = (timeStr) => {
      if (!timeStr) return null;
      const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
      if (!match) return null;
      let [_, h, m, p] = match;
      let hours = parseInt(h, 10);
      const minutes = parseInt(m, 10);
      p = p.toUpperCase();
      if (hours === 12) hours = (p === 'AM' ? 0 : 12);
      else if (p === 'PM') hours += 12;
      return hours * 60 + minutes;
    };
    const sMin = parse12HourToMinutes(st);
    const eMin = parse12HourToMinutes(et);
    if (sMin !== null && eMin !== null && eMin <= sMin) {
      return res.status(400).json({ error: 'End time must be later than start time.' });
    }
  }

  const result = db.prepare(`
    INSERT INTO events (title, description, date, time, location, speaker, speaker_role, category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    title.trim(),
    description || '',
    date,
    time,
    location.trim(),
    speaker.trim(),
    speaker_role ? speaker_role.trim() : '',
    category || 'General'
  );

  logAudit(adminId, 'EVENT_CREATED', 'event', result.lastInsertRowid, `Created college event: "${title}" on ${date}.`);

  res.status(201).json({ message: 'Event created successfully!' });
});

// 14. Create Official Resource
router.post('/resources', (req, res) => {
  const adminId = req.user.id;
  const { title, category, description, url } = req.body;

  if (!title || !url || !category) {
    return res.status(400).json({ error: 'Please provide title, category, and URL.' });
  }

  const result = db.prepare(`
    INSERT INTO resources (title, category, description, url, shared_by_user_id, is_college_official)
    VALUES (?, ?, ?, ?, ?, 1)
  `).run(title.trim(), category, description || '', url.trim(), adminId);

  logAudit(adminId, 'RESOURCE_ADDED', 'resource', result.lastInsertRowid, `Added official college resource: "${title}".`);

  res.status(201).json({ message: 'Official resource published successfully!' });
});

// ====================================================
// 15. FACULTY MANAGEMENT & GRANULAR PERMISSIONS
// ====================================================

// List All Faculty with Department, Status, and Permissions
router.get('/faculty', (req, res) => {
  const facultyRows = db.prepare(`
    SELECT u.id, u.name, u.email as college_email, u.email, u.status as user_status, u.created_at,
           fp.employee_id, fp.department, fp.designation, fp.phone, fp.personal_email,
           fp.profile_photo, fp.approval_status
    FROM users u
    JOIN faculty_profiles fp ON u.id = fp.user_id
    WHERE u.role = 'faculty'
    ORDER BY fp.department ASC, u.name ASC
  `).all();

  const facultyWithPermissions = facultyRows.map(f => ({
    ...f,
    permissions: getFacultyPermissions(f.id)
  }));

  res.json({ faculty: facultyWithPermissions });
});

// Update Faculty Department Association
router.put('/faculty/:id/department', (req, res) => {
  const adminId = req.user.id;
  const facultyUserId = req.params.id;
  const { department } = req.body;

  if (!department) {
    return res.status(400).json({ error: 'Please specify the new department.' });
  }

  const facUser = db.prepare("SELECT name FROM users WHERE id = ? AND role = 'faculty'").get(facultyUserId);
  if (!facUser) {
    return res.status(404).json({ error: 'Faculty account not found.' });
  }

  db.prepare(`
    UPDATE faculty_profiles 
    SET department = ?
    WHERE user_id = ?
  `).run(department, facultyUserId);

  logAudit(
    adminId,
    'FACULTY_DEPARTMENT_CHANGED',
    'faculty',
    facultyUserId,
    `Admin reassigned faculty coordinator ${facUser.name} to department: ${department}.`,
    department
  );

  res.json({ message: `Department for ${facUser.name} successfully updated to ${department}.` });
});

// Activate or Deactivate Faculty Account
router.put('/faculty/:id/status', (req, res) => {
  const adminId = req.user.id;
  const facultyUserId = req.params.id;
  const { status } = req.body; // 'active' | 'suspended' | 'pending'

  if (!['active', 'suspended', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  const facUser = db.prepare("SELECT name FROM users WHERE id = ? AND role = 'faculty'").get(facultyUserId);
  if (!facUser) {
    return res.status(404).json({ error: 'Faculty account not found.' });
  }

  db.prepare('UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, facultyUserId);

  logAudit(
    adminId,
    'FACULTY_STATUS_CHANGED',
    'faculty',
    facultyUserId,
    `Admin updated faculty account status for ${facUser.name} to '${status}'.`
  );

  res.json({ message: `Faculty account status updated to ${status}.` });
});

// ====================================================
// 15.1 FACULTY PERMISSION DEFINITIONS MANAGEMENT
// ====================================================

// List All Defined Permissions (Predefined + Custom)
router.get('/permissions', (req, res) => {
  try {
    const permissions = getAllPermissionDefinitions();
    res.json({ permissions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve permissions list.' });
  }
});

// Create a New Custom Permission
router.post('/permissions', (req, res) => {
  const adminId = req.user.id;
  const { name, description, associated_action, category } = req.body;

  const trimmedName = String(name || '').trim();
  const trimmedDesc = String(description || '').trim();

  if (!trimmedName) {
    return res.status(400).json({ error: 'Permission Name is required and cannot be empty.' });
  }
  if (!trimmedDesc) {
    return res.status(400).json({ error: 'Permission Description is required and cannot be empty.' });
  }

  try {
    const newPerm = createPermissionDefinition({
      name: trimmedName,
      description: trimmedDesc,
      associated_action: associated_action || 'none',
      category: category || 'Custom',
      created_by: adminId
    });

    logAudit(
      adminId,
      'PERMISSION_CREATED',
      'permission',
      newPerm.id,
      `Admin created new permission: "${newPerm.name}" (${newPerm.permission_key}). Associated action: ${newPerm.associated_action}.`
    );

    res.status(201).json({
      message: `Permission "${newPerm.name}" created successfully.`,
      permission: newPerm
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to create permission.' });
  }
});

// Edit Permission Details
router.put('/permissions/:id', (req, res) => {
  const adminId = req.user.id;
  const permId = req.params.id;
  const { name, description, associated_action, is_active } = req.body;

  try {
    const updated = updatePermissionDefinition(permId, {
      name,
      description,
      associated_action,
      is_active
    });

    logAudit(
      adminId,
      'PERMISSION_UPDATED',
      'permission',
      updated.id,
      `Admin updated permission "${updated.name}" (${updated.permission_key}). Active: ${updated.is_active}.`
    );

    res.json({
      message: `Permission "${updated.name}" updated successfully.`,
      permission: updated
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to update permission.' });
  }
});

// Toggle Permission Active/Inactive Status
router.put('/permissions/:id/toggle-status', (req, res) => {
  const adminId = req.user.id;
  const permId = req.params.id;

  try {
    const toggled = togglePermissionStatus(permId);

    logAudit(
      adminId,
      'PERMISSION_STATUS_TOGGLED',
      'permission',
      toggled.id,
      `Admin changed status for permission "${toggled.name}" to ${toggled.is_active ? 'Active' : 'Inactive'}.`
    );

    res.json({
      message: `Permission "${toggled.name}" is now ${toggled.is_active ? 'Active' : 'Deactivated'}.`,
      permission: toggled
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to toggle permission status.' });
  }
});

// Grant or Revoke Granular Permissions
router.put('/faculty/:id/permissions', (req, res) => {
  const adminId = req.user.id;
  const facultyUserId = req.params.id;
  const { permissions } = req.body;

  if (!Array.isArray(permissions)) {
    return res.status(400).json({ error: 'Permissions must be provided as an array.' });
  }

  // Fetch all active permission keys defined in database
  const allActivePerms = getAllPermissionDefinitions().filter(p => p.is_active === 1);
  const validPermissions = allActivePerms.map(p => p.permission_key);

  const filteredPermissions = permissions.filter(p => validPermissions.includes(p));

  const facUser = db.prepare("SELECT name FROM users WHERE id = ? AND role = 'faculty'").get(facultyUserId);
  if (!facUser) {
    return res.status(404).json({ error: 'Faculty account not found.' });
  }

  const success = setFacultyPermissions(facultyUserId, filteredPermissions, adminId);
  if (!success) {
    return res.status(500).json({ error: 'Failed to update faculty permissions.' });
  }

  logAudit(
    adminId,
    'FACULTY_PERMISSIONS_UPDATED',
    'faculty',
    facultyUserId,
    `Admin updated permissions for ${facUser.name}: [${filteredPermissions.join(', ')}].`
  );

  res.json({
    message: `Permissions successfully saved for ${facUser.name}.`,
    permissions: filteredPermissions
  });
});

// Administrator Reset / Set Faculty Password
router.put('/faculty/:id/password', (req, res) => {
  const adminId = req.user.id;
  const facultyUserId = req.params.id;
  const { newPassword } = req.body;

  const targetUser = db.prepare("SELECT id, name, email FROM users WHERE id = ? AND role = 'faculty'").get(facultyUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Faculty account not found.' });
  }

  if (newPassword && newPassword.trim().length > 0 && newPassword.trim().length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const passwordToSet = newPassword && newPassword.trim().length >= 8 
    ? newPassword.trim() 
    : 'Mentoring@2024';

  const newHash = hashPassword(passwordToSet);
  db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newHash, facultyUserId);

  logAudit(
    adminId,
    'FACULTY_PASSWORD_RESET',
    'faculty',
    facultyUserId,
    `Admin reset password for faculty member ${targetUser.name} (${targetUser.email}).`
  );

  res.json({ 
    message: `Password for ${targetUser.name} has been securely updated.`,
    temporaryPassword: passwordToSet
  });
});

// ====================================================
// 16. ADMIN REPORTS & ANALYTICS (OVERALL & DEPT-WISE)
// ====================================================

// Primary Option 1: Overall Reports
router.get('/reports/overall', (req, res) => {
  const reportData = getOverallReportData();
  res.json({ report: reportData });
});

router.get('/reports/overall/export', async (req, res) => {
  const format = (req.query.format || 'pdf').toLowerCase();
  const reportData = getOverallReportData();
  const dateStr = new Date().toISOString().slice(0, 10);

  logAudit(
    req.user.id,
    'OVERALL_REPORT_EXPORTED',
    'institution_report',
    null,
    `Administrator exported Overall Institution Report in ${format.toUpperCase()} format.`
  );

  if (format === 'csv') {
    const csv = exportToCSV(reportData, true);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_Overall_Report_${dateStr}.csv"`);
    return res.send(csv);
  }

  if (format === 'excel' || format === 'xlsx') {
    const excelBuffer = await exportToExcel(reportData, true);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_Overall_Report_${dateStr}.xlsx"`);
    return res.send(excelBuffer);
  }

  // Default: PDF
  const pdfBuffer = await exportToPDF(reportData, true);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="GPREC_Overall_Report_${dateStr}.pdf"`);
  return res.send(pdfBuffer);
});

// Primary Option 2: Department-wise Reports
router.get('/reports/department/:department', (req, res) => {
  const { department } = req.params;
  const reportData = getDepartmentReportData(department);
  res.json({ report: reportData });
});

router.get('/reports/department/:department/export', async (req, res) => {
  const { department } = req.params;
  const format = (req.query.format || 'pdf').toLowerCase();
  const reportData = getDepartmentReportData(department);
  const safeDeptFilename = department.replace(/[^a-zA-Z0-9]/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);

  logAudit(
    req.user.id,
    'DEPARTMENT_REPORT_EXPORTED',
    'department_report',
    null,
    `Administrator exported Department Report for ${department} in ${format.toUpperCase()} format.`
  );

  if (format === 'csv') {
    const csv = exportToCSV(reportData, false);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_${safeDeptFilename}_Department_Report_${dateStr}.csv"`);
    return res.send(csv);
  }

  if (format === 'excel' || format === 'xlsx') {
    const excelBuffer = await exportToExcel(reportData, false);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_${safeDeptFilename}_Department_Report_${dateStr}.xlsx"`);
    return res.send(excelBuffer);
  }

  // Default: PDF
  const pdfBuffer = await exportToPDF(reportData, false);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="GPREC_${safeDeptFilename}_Department_Report_${dateStr}.pdf"`);
  return res.send(pdfBuffer);
});

// ====================================================
// SEPARATE DIRECTORY TOOLS (STUDENT & ALUMNI)
// ====================================================

// Student Directory Preview Data
router.get('/reports/students', (req, res) => {
  const { department, status, search } = req.query;
  const students = getStudentDirectoryData(department || 'all', status || 'all', search || '');
  res.json({
    success: true,
    count: students.length,
    totalCount: students.length,
    department: department || 'all',
    status: status || 'all',
    students
  });
});

// Student Directory Export
router.get('/reports/students/export', async (req, res) => {
  const { department, status, search } = req.query;
  const format = (req.query.format || 'pdf').toLowerCase();
  const students = getStudentDirectoryData(department || 'all', status || 'all', search || '');

  const safeDept = department && department !== 'all' ? `_${department.replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const dateStr = new Date().toISOString().slice(0, 10);

  logAudit(
    req.user.id,
    'STUDENT_DIRECTORY_EXPORTED',
    'student_directory',
    null,
    `Administrator exported Student Directory (${students.length} records) in ${format.toUpperCase()} format.`
  );

  if (format === 'csv') {
    const csv = exportStudentDirectoryToCSV(students, department || 'all');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_Student_Directory${safeDept}_${dateStr}.csv"`);
    return res.send(csv);
  }

  if (format === 'excel' || format === 'xlsx') {
    const excelBuffer = await exportStudentDirectoryToExcel(students, department || 'all');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_Student_Directory${safeDept}_${dateStr}.xlsx"`);
    return res.send(excelBuffer);
  }

  // Default: PDF
  const pdfBuffer = await exportStudentDirectoryToPDF(students, department || 'all');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="GPREC_Student_Directory${safeDept}_${dateStr}.pdf"`);
  return res.send(pdfBuffer);
});

// Alumni Directory Preview Data
router.get('/reports/mentors', (req, res) => {
  const { department, approval, search } = req.query;
  const mentors = getAlumniDirectoryData(department || 'all', approval || 'all', search || '');
  res.json({
    success: true,
    count: mentors.length,
    totalCount: mentors.length,
    department: department || 'all',
    approval: approval || 'all',
    mentors
  });
});

// Alumni Directory Export
router.get('/reports/mentors/export', async (req, res) => {
  const { department, approval, search } = req.query;
  const format = (req.query.format || 'pdf').toLowerCase();
  const mentors = getAlumniDirectoryData(department || 'all', approval || 'all', search || '');

  const safeDept = department && department !== 'all' ? `_${department.replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const dateStr = new Date().toISOString().slice(0, 10);

  logAudit(
    req.user.id,
    'ALUMNI_DIRECTORY_EXPORTED',
    'alumni_directory',
    null,
    `Administrator exported Alumni Directory (${mentors.length} records) in ${format.toUpperCase()} format.`
  );

  if (format === 'csv') {
    const csv = exportAlumniDirectoryToCSV(mentors, department || 'all');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_Alumni_Directory${safeDept}_${dateStr}.csv"`);
    return res.send(csv);
  }

  if (format === 'excel' || format === 'xlsx') {
    const excelBuffer = await exportAlumniDirectoryToExcel(mentors, department || 'all');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="GPREC_Alumni_Directory${safeDept}_${dateStr}.xlsx"`);
    return res.send(excelBuffer);
  }

  // Default: PDF
  const pdfBuffer = await exportAlumniDirectoryToPDF(mentors, department || 'all');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="GPREC_Alumni_Directory${safeDept}_${dateStr}.pdf"`);
  return res.send(pdfBuffer);
});

// ====================================================
// 17. ADMIN CONFIGURABLE MENTOR CAPACITY
// ====================================================

// Get Current Capacity & Impact Analysis
router.get('/settings/mentor-capacity', (req, res) => {
  const currentCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);

  // Identify mentors currently over a specified capacity or current capacity
  const checkCapacity = req.query.proposed ? parseInt(req.query.proposed, 10) : currentCapacity;

  const mentorsWithLoad = db.prepare(`
    SELECT u.id, u.name, mp.company, mp.department, mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.approval_status = 'approved'
  `).all();

  const affectedMentors = mentorsWithLoad
    .filter(m => m.active_mentees > checkCapacity)
    .map(m => ({
      id: m.id,
      name: m.name,
      company: m.company,
      department: m.department,
      active_mentees: m.active_mentees,
      excess_count: m.active_mentees - checkCapacity
    }));

  res.json({
    currentCapacity,
    defaultCapacity: 3,
    totalApprovedMentors: mentorsWithLoad.length,
    affectedMentors,
    hasOverCapacityMentors: affectedMentors.length > 0
  });
});

// Update Mentor Capacity Setting with Warning & Confirmation
router.put('/settings/mentor-capacity', (req, res) => {
  const adminId = req.user.id;
  const { capacity, confirmed } = req.body;

  const newCapacity = parseInt(capacity, 10);
  if (isNaN(newCapacity) || newCapacity < 1 || newCapacity > 20) {
    return res.status(400).json({ error: 'Mentor capacity must be a sensible positive integer between 1 and 20.' });
  }

  // Check which mentors currently exceed this new capacity
  const mentorsWithLoad = db.prepare(`
    SELECT u.id, u.name, mp.company, mp.department,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.approval_status = 'approved'
  `).all();

  const affectedMentors = mentorsWithLoad
    .filter(m => m.active_mentees > newCapacity)
    .map(m => ({
      id: m.id,
      name: m.name,
      company: m.company,
      department: m.department,
      active_mentees: m.active_mentees,
      excess_count: m.active_mentees - newCapacity
    }));

  // If reducing below existing allocations and not explicitly confirmed:
  if (affectedMentors.length > 0 && !confirmed) {
    return res.status(409).json({
      warning: true,
      requiresConfirmation: true,
      message: `Reducing capacity to ${newCapacity} affects ${affectedMentors.length} mentor(s) who currently have more than ${newCapacity} active student mentees.`,
      affectedMentors
    });
  }

  // Update persistent configuration setting
  setSetting('default_mentor_capacity', newCapacity, adminId);

  // Update max_mentees for all mentors to maintain consistency
  db.prepare('UPDATE mentor_profiles SET max_mentees = ?').run(newCapacity);

  logAudit(
    adminId,
    'MENTOR_CAPACITY_CHANGED',
    'system_setting',
    null,
    `Admin updated default mentor capacity to ${newCapacity} mentees per mentor.${affectedMentors.length > 0 ? ` (Preserved ${affectedMentors.length} mentors temporarily over capacity; no assignments removed).` : ''}`
  );

  res.json({
    message: `Default mentor capacity successfully updated to ${newCapacity} mentees per mentor.`,
    capacity: newCapacity,
    affectedMentors,
    preservedCount: affectedMentors.length
  });
});

// ====================================================
// 18. DATA ERROR REPORTS RESOLUTION
// ====================================================

router.get('/error-reports', (req, res) => {
  const { status, department } = req.query;
  let query = `
    SELECT re.*, u.name as reporter_name, u.email as reporter_email,
           r.name as resolver_name
    FROM record_error_reports re
    LEFT JOIN users u ON re.reported_by = u.id
    LEFT JOIN users r ON re.resolved_by = r.id
    WHERE 1=1
  `;
  const params = [];

  if (status && status !== 'all') {
    query += ' AND re.status = ?';
    params.push(status);
  }

  if (department && department !== 'all') {
    query += ' AND re.department = ?';
    params.push(department);
  }

  query += ' ORDER BY re.created_at DESC';

  const reports = db.prepare(query).all(...params);
  res.json({ reports });
});

router.put('/error-reports/:id', (req, res) => {
  const adminId = req.user.id;
  const reportId = req.params.id;
  const { status, resolution_notes } = req.body; // 'resolved' | 'dismissed' | 'investigating'

  if (!['resolved', 'dismissed', 'investigating'].includes(status)) {
    return res.status(400).json({ error: 'Invalid report status.' });
  }

  db.prepare(`
    UPDATE record_error_reports
    SET status = ?, resolved_by = ?, resolution_notes = ?, resolved_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(status, adminId, resolution_notes || '', reportId);

  logAudit(
    adminId,
    'ERROR_REPORT_RESOLVED',
    'record_error_report',
    reportId,
    `Admin updated error report #${reportId} status to '${status}'. Notes: ${resolution_notes || 'None'}`
  );

  res.json({ message: `Error report #${reportId} updated to ${status}.` });
});

// ====================================================
// 19. INSTITUTION SETTINGS (DOMAINS, ETC.)
// ====================================================

router.get('/settings', (req, res) => {
  const defaultCapacity = getSetting('default_mentor_capacity', '3');
  const domains = getSetting('college_email_domains', 'gprec.ac.in,college.edu');

  res.json({
    settings: {
      default_mentor_capacity: defaultCapacity,
      college_email_domains: domains
    }
  });
});

router.put('/settings', (req, res) => {
  const adminId = req.user.id;
  const { college_email_domains } = req.body;

  if (college_email_domains) {
    setSetting('college_email_domains', college_email_domains.trim(), adminId);
    logAudit(adminId, 'SETTINGS_UPDATED', 'system_setting', null, `Updated college email domains: ${college_email_domains}`);
  }

  res.json({ message: 'Settings saved successfully.' });
});

// ====================================================
// 20. CENTRALIZED DEPARTMENT MANAGEMENT (FEATURE 2)
// ====================================================

// 20.1 List all departments with real-time statistics
router.get('/departments', (req, res) => {
  try {
    const departments = db.prepare(`
      SELECT d.id, d.code, d.name, d.status, d.created_at, d.updated_at,
        (SELECT COUNT(*) FROM student_profiles sp WHERE sp.department_id = d.id OR sp.department = d.name COLLATE NOCASE) as student_count,
        (SELECT COUNT(*) FROM student_profiles sp WHERE sp.department_id = d.id OR sp.department = d.name COLLATE NOCASE) as students_count,
        (SELECT COUNT(*) FROM mentor_profiles mp WHERE mp.department_id = d.id OR mp.department = d.name COLLATE NOCASE) as mentor_count,
        (SELECT COUNT(*) FROM mentor_profiles mp WHERE mp.department_id = d.id OR mp.department = d.name COLLATE NOCASE) as mentors_count,
        (SELECT COUNT(*) FROM faculty_profiles fp WHERE fp.department_id = d.id OR fp.department = d.name COLLATE NOCASE) as faculty_count,
        (SELECT COUNT(*) FROM mentor_assignments ma 
         JOIN student_profiles sp ON ma.student_id = sp.user_id 
         WHERE (sp.department_id = d.id OR sp.department = d.name COLLATE NOCASE) AND ma.status = 'active') as active_assignments_count
      FROM departments d
      ORDER BY d.name ASC
    `).all();

    res.json({ departments });
  } catch (err) {
    console.error('Failed to get departments:', err);
    res.status(500).json({ error: 'Failed to retrieve departments' });
  }
});

// 20.2 Add a new department
router.post('/departments', (req, res) => {
  const adminId = req.user.id;
  const { name, code } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Department name is required.' });
  }
  if (!code || !code.trim()) {
    return res.status(400).json({ error: 'Department code is required.' });
  }

  const cleanName = name.trim();
  const cleanCode = code.trim().toUpperCase();

  // Duplicate checks
  const existingName = db.prepare('SELECT id FROM departments WHERE name = ? COLLATE NOCASE').get(cleanName);
  if (existingName) {
    return res.status(409).json({ error: `A department with name "${cleanName}" already exists.` });
  }

  const existingCode = db.prepare('SELECT id FROM departments WHERE code = ? COLLATE NOCASE').get(cleanCode);
  if (existingCode) {
    return res.status(409).json({ error: `A department with code "${cleanCode}" already exists.` });
  }

  try {
    const result = db.prepare(`
      INSERT INTO departments (code, name, status)
      VALUES (?, ?, 'active')
    `).run(cleanCode, cleanName);

    logAudit(adminId, 'DEPARTMENT_CREATED', 'department', result.lastInsertRowid, `Admin added department "${cleanName}" (${cleanCode}).`, cleanName);

    const created = db.prepare('SELECT * FROM departments WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ message: 'Department added successfully.', department: created });
  } catch (err) {
    console.error('Failed to add department:', err);
    res.status(500).json({ error: 'Failed to create department' });
  }
});

// 20.3 Edit / Rename a department
router.put('/departments/:id', (req, res) => {
  const adminId = req.user.id;
  const deptId = req.params.id;
  const { name, code } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Department name is required.' });
  }

  const cleanName = name.trim();
  const cleanCode = (code && code.trim()) ? code.trim().toUpperCase() : null;

  const current = db.prepare('SELECT * FROM departments WHERE id = ?').get(deptId);
  if (!current) {
    return res.status(404).json({ error: 'Department not found.' });
  }

  // Duplicate checks against other departments
  const existingName = db.prepare('SELECT id FROM departments WHERE name = ? COLLATE NOCASE AND id != ?').get(cleanName, deptId);
  if (existingName) {
    return res.status(409).json({ error: `Another department already uses the name "${cleanName}".` });
  }

  if (cleanCode) {
    const existingCode = db.prepare('SELECT id FROM departments WHERE code = ? COLLATE NOCASE AND id != ?').get(cleanCode, deptId);
    if (existingCode) {
      return res.status(409).json({ error: `Another department already uses code "${cleanCode}".` });
    }
  }

  try {
    db.exec('BEGIN TRANSACTION;');

    const oldName = current.name;
    const finalCode = cleanCode || current.code;

    db.prepare(`
      UPDATE departments 
      SET name = ?, code = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(cleanName, finalCode, deptId);

    // Synchronize department name and ID in all profiles
    db.prepare(`
      UPDATE student_profiles 
      SET department = ?, department_id = ? 
      WHERE department_id = ? OR department = ? COLLATE NOCASE
    `).run(cleanName, deptId, deptId, oldName);

    db.prepare(`
      UPDATE mentor_profiles 
      SET department = ?, department_id = ? 
      WHERE department_id = ? OR department = ? COLLATE NOCASE
    `).run(cleanName, deptId, deptId, oldName);

    db.prepare(`
      UPDATE faculty_profiles 
      SET department = ?, department_id = ? 
      WHERE department_id = ? OR department = ? COLLATE NOCASE
    `).run(cleanName, deptId, deptId, oldName);

    db.prepare(`
      UPDATE record_error_reports 
      SET department = ? 
      WHERE department = ? COLLATE NOCASE
    `).run(cleanName, oldName);

    db.prepare(`
      UPDATE audit_logs 
      SET department = ? 
      WHERE department = ? COLLATE NOCASE
    `).run(cleanName, oldName);

    logAudit(adminId, 'DEPARTMENT_RENAMED', 'department', deptId, `Renamed department from "${oldName}" to "${cleanName}" (${finalCode}).`, cleanName);

    db.exec('COMMIT;');

    const updated = db.prepare('SELECT * FROM departments WHERE id = ?').get(deptId);
    res.json({ message: 'Department updated successfully.', department: updated });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Failed to rename department:', err);
    res.status(500).json({ error: 'Failed to update department' });
  }
});

// 20.4 Department deactivation impact analysis
router.get('/departments/:id/impact', (req, res) => {
  const deptId = req.params.id;
  const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(deptId);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found.' });
  }

  const studentsCount = db.prepare(`
    SELECT COUNT(*) as c FROM student_profiles WHERE department_id = ? OR department = ? COLLATE NOCASE
  `).get(deptId, dept.name).c;

  const mentorsCount = db.prepare(`
    SELECT COUNT(*) as c FROM mentor_profiles WHERE department_id = ? OR department = ? COLLATE NOCASE
  `).get(deptId, dept.name).c;

  const facultyCount = db.prepare(`
    SELECT COUNT(*) as c FROM faculty_profiles WHERE department_id = ? OR department = ? COLLATE NOCASE
  `).get(deptId, dept.name).c;

  const activeAssignmentsCount = db.prepare(`
    SELECT COUNT(*) as c FROM mentor_assignments ma 
    JOIN student_profiles sp ON ma.student_id = sp.user_id 
    WHERE (sp.department_id = ? OR sp.department = ? COLLATE NOCASE) AND ma.status = 'active'
  `).get(deptId, dept.name).c;

  let warning = '';
  if (studentsCount > 0 || mentorsCount > 0 || activeAssignmentsCount > 0) {
    warning = `Warning: This department has ${studentsCount} registered student(s), ${mentorsCount} mentor(s), and ${activeAssignmentsCount} active mentorship match(es). Deactivating will hide this department from new student/alumni registrations and prevent new matches, but all existing users, historical records, and ongoing assignments will be strictly preserved.`;
  } else {
    warning = 'No active users or assignments are currently linked to this department. It can be safely deactivated.';
  }

  res.json({
    department: dept,
    impact: {
      students_count: studentsCount,
      mentors_count: mentorsCount,
      faculty_count: facultyCount,
      active_assignments_count: activeAssignmentsCount,
      warning
    }
  });
});

// 20.5 Department status toggle (Safe deactivation / reactivation)
router.put('/departments/:id/status', (req, res) => {
  const adminId = req.user.id;
  const deptId = req.params.id;
  const { status } = req.body;

  const cleanStatus = status ? status.trim().toLowerCase() : '';
  if (!['active', 'inactive'].includes(cleanStatus)) {
    return res.status(400).json({ error: 'Invalid status. Must be "active" or "inactive".' });
  }

  const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(deptId);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found.' });
  }

  db.prepare(`
    UPDATE departments 
    SET status = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(cleanStatus, deptId);

  logAudit(adminId, 'DEPARTMENT_STATUS_CHANGED', 'department', deptId, `Changed department "${dept.name}" status to "${cleanStatus}".`, dept.name);

  const updated = db.prepare('SELECT * FROM departments WHERE id = ?').get(deptId);
  res.json({
    message: `Department "${dept.name}" is now ${cleanStatus}. Existing records remain preserved.`,
    department: updated
  });
});

// ====================================================
// 21. MENTOR CHANGE REQUESTS REVIEW (FEATURE 4)
// ====================================================

router.get('/mentor-change-requests', (req, res) => {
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
      LEFT JOIN student_profiles sp ON s.id = sp.user_id
      JOIN users m ON mcr.current_mentor_id = m.id
      LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
      LEFT JOIN users rev ON mcr.reviewed_by = rev.id
      ORDER BY 
        CASE mcr.status WHEN 'Pending' THEN 1 ELSE 2 END,
        mcr.created_at DESC
    `).all();

    res.json({ requests, changeRequests: requests });
  } catch (err) {
    console.error('Failed to load mentor change requests:', err);
    res.status(500).json({ error: 'Failed to load mentor change requests' });
  }
});

router.put('/mentor-change-requests/:id/respond', (req, res) => {
  const adminId = req.user.id;
  const requestId = req.params.id;
  const { action, reviewer_comments } = req.body;

  const cleanAction = action ? action.trim().toLowerCase() : '';
  if (!['approve', 'approved', 'reject', 'rejected'].includes(cleanAction)) {
    return res.status(400).json({ error: 'Action must be either "approve" or "reject".' });
  }
  const isApprove = cleanAction.startsWith('approve');
  const comments = (reviewer_comments || req.body.response_notes || '').trim();

  const request = db.prepare('SELECT * FROM mentor_change_requests WHERE id = ?').get(requestId);
  if (!request) {
    return res.status(404).json({ error: 'Mentor change request not found.' });
  }

  if (request.status !== 'Pending') {
    return res.status(400).json({ error: `Request has already been ${request.status.toLowerCase()}.` });
  }

  try {
    db.exec('BEGIN TRANSACTION;');

    if (isApprove) {
      // 1. Verify and safely close old assignment
      const activeAssignment = db.prepare(`
        SELECT * FROM mentor_assignments 
        WHERE student_id = ? AND status = 'active'
      `).get(request.student_id);

      if (activeAssignment) {
        db.prepare(`
          UPDATE mentor_assignments 
          SET status = 'completed', notes = 'Assignment safely closed upon approved mentor-change request' 
          WHERE id = ?
        `).run(activeAssignment.id);
      }

      // 2. Mark request Approved
      db.prepare(`
        UPDATE mentor_change_requests 
        SET status = 'Approved', reviewed_by = ?, reviewer_comments = ?, responded_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(adminId, comments || 'Approved by administrator', requestId);

      // 3. Notify student
      createNotification(
        request.student_id,
        'Mentor Change Request Approved',
        `Your request for a mentor change has been approved by the Administrator. Your previous assignment has been safely closed, and you are now free to explore the alumni directory and request a new mentor.`,
        'success'
      );

      logAudit(adminId, 'MENTOR_CHANGE_APPROVED', 'mentor_change_request', requestId, `Admin approved mentor change request #${requestId} for student ID ${request.student_id}.`);
    } else {
      // Reject
      db.prepare(`
        UPDATE mentor_change_requests 
        SET status = 'Rejected', reviewed_by = ?, reviewer_comments = ?, responded_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(adminId, comments || 'Declined upon administrative review', requestId);

      createNotification(
        request.student_id,
        'Mentor Change Request Update',
        `Your request for a mentor change was reviewed and could not be approved at this time. Notes: ${comments || 'Please consult your faculty coordinator.'}`,
        'info'
      );

      logAudit(adminId, 'MENTOR_CHANGE_REJECTED', 'mentor_change_request', requestId, `Admin rejected mentor change request #${requestId} for student ID ${request.student_id}.`);
    }

    db.exec('COMMIT;');

    res.json({ message: `Mentor change request #${requestId} has been ${action === 'approve' ? 'approved' : 'rejected'}.` });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (rb) {}
    console.error('Failed to respond to mentor change request:', err);
    res.status(500).json({ error: 'Failed to process request.' });
  }
});

// ====================================================
// 22. MENTOR FEEDBACK DIRECTORY (FEATURE 5)
// ====================================================

router.get('/mentor-feedback', (req, res) => {
  try {
    const feedback = db.prepare(`
      SELECT mf.*,
             s.name as student_name, s.email as student_email,
             sp.student_id as student_roll, sp.student_id as student_college_id,
             sp.department as department, sp.department as student_department,
             m.name as mentor_name, m.email as mentor_email,
             mp.company as mentor_company, mp.job_role as mentor_job_role,
             ma.assigned_at, ma.status as assignment_status
      FROM mentor_feedback mf
      JOIN users s ON mf.student_id = s.id
      LEFT JOIN student_profiles sp ON s.id = sp.user_id
      JOIN users m ON mf.mentor_id = m.id
      LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
      JOIN mentor_assignments ma ON mf.assignment_id = ma.id
      ORDER BY mf.updated_at DESC
    `).all();

    res.json({ feedback });
  } catch (err) {
    console.error('Failed to load mentor feedback:', err);
    res.status(500).json({ error: 'Failed to load mentor feedback' });
  }
});

// ====================================================
// 23. EMAIL NOTIFICATION HISTORY & RETRY MANAGEMENT
// ====================================================

router.get('/email-notifications', (req, res) => {
  const { status, notification_type, search } = req.query;

  try {
    let query = `
      SELECT en.*,
             u.name as recipient_name,
             u.role as recipient_role,
             mr.student_id as match_student_id,
             mr.mentor_id as match_mentor_id,
             s.name as student_name,
             m.name as mentor_name
      FROM email_notifications en
      LEFT JOIN users u ON en.recipient_user_id = u.id
      LEFT JOIN mentor_match_requests mr ON en.request_id = mr.id
      LEFT JOIN users s ON mr.student_id = s.id
      LEFT JOIN users m ON mr.mentor_id = m.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all' && status !== 'All') {
      query += ' AND LOWER(en.status) = LOWER(?)';
      params.push(status);
    }

    if (notification_type && notification_type !== 'all' && notification_type !== 'All') {
      query += ' AND en.notification_type = ?';
      params.push(notification_type);
    }

    if (search && search.trim()) {
      const term = `%${search.trim().toLowerCase()}%`;
      query += ` AND (
        LOWER(en.recipient_email) LIKE ? OR
        LOWER(COALESCE(u.name, '')) LIKE ? OR
        LOWER(COALESCE(s.name, '')) LIKE ? OR
        LOWER(COALESCE(m.name, '')) LIKE ?
      )`;
      params.push(term, term, term, term);
    }

    query += ' ORDER BY en.created_at DESC';

    const notifications = db.prepare(query).all(...params);

    // Compute metrics
    const totalCount = db.prepare('SELECT COUNT(*) as count FROM email_notifications').get().count;
    const sentCount = db.prepare("SELECT COUNT(*) as count FROM email_notifications WHERE status = 'Sent'").get().count;
    const failedCount = db.prepare("SELECT COUNT(*) as count FROM email_notifications WHERE status = 'Failed'").get().count;
    const pendingCount = db.prepare("SELECT COUNT(*) as count FROM email_notifications WHERE status = 'Pending'").get().count;

    res.json({
      notifications,
      metrics: {
        total: totalCount,
        sent: sentCount,
        failed: failedCount,
        pending: pendingCount
      }
    });
  } catch (err) {
    console.error('Failed to load email notifications:', err);
    res.status(500).json({ error: 'Failed to load email notification history.' });
  }
});

router.post('/email-notifications/:id/retry', async (req, res) => {
  const adminId = req.user.id;
  const notificationId = req.params.id;

  try {
    const notif = db.prepare('SELECT * FROM email_notifications WHERE id = ?').get(notificationId);
    if (!notif) {
      return res.status(404).json({ error: 'Notification record not found.' });
    }

    const result = await retryNotification(db, notificationId);

    logAudit(
      adminId,
      'EMAIL_NOTIFICATION_RETRY',
      'email_notification',
      notificationId,
      `Admin initiated retry for email notification #${notificationId} (${notif.notification_type} to ${notif.recipient_email}). Result: ${result.success ? 'Success' : 'Failed'}`
    );

    if (!result.success) {
      return res.status(400).json({
        error: result.message,
        notification: result.notification
      });
    }

    res.json({
      message: result.message,
      notification: result.notification
    });
  } catch (err) {
    console.error(`Failed to retry notification #${notificationId}:`, err);
    res.status(500).json({ error: 'Internal error while processing notification retry.' });
  }
});

export default router;
