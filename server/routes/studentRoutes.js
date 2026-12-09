import express from 'express';
import { 
  db, 
  createNotification, 
  getSetting, 
  getStudentNotificationCounts, 
  markStudentRecordsSeen 
} from '../db.js';
import { authenticateToken, requireRole } from '../auth.js';
import { getUserWithProfile } from './authRoutes.js';
import { sendMentorRequestNotification, recordAndDispatchNotification } from '../services/emailService.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('student'));

// 1. Student Dashboard Data
router.get('/dashboard', (req, res) => {
  const studentId = req.user.id;
  const user = getUserWithProfile(studentId);

  // Check assigned mentor
  const assignment = db.prepare(`
    SELECT ma.id as assignment_id, ma.assigned_at, ma.notes as assignment_notes,
           u.id as mentor_id, u.name as mentor_name, u.email as mentor_email,
           mp.company as mentor_company, mp.job_role as mentor_job_role,
           mp.department as mentor_department, mp.graduation_year as mentor_grad_year,
           mp.areas_of_expertise as mentor_expertise, mp.bio as mentor_bio,
           mp.availability_schedule as mentor_availability, mp.meeting_link as mentor_meeting_link,
           mp.preferred_meeting_mode as mentor_meeting_mode
    FROM mentor_assignments ma
    JOIN users u ON ma.mentor_id = u.id
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE ma.student_id = ? AND ma.status = 'active'
  `).get(studentId);

  // Next upcoming session
  const nextSession = db.prepare(`
    SELECT s.*, u.name as mentor_name, mp.company as mentor_company
    FROM mentoring_sessions s
    JOIN users u ON s.mentor_id = u.id
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE s.student_id = ? AND s.status IN ('Accepted', 'Requested') 
      AND s.session_date >= date('now')
    ORDER BY s.session_date ASC, s.start_time ASC
    LIMIT 1
  `).get(studentId);

  // Recent 5 sessions
  const recentSessions = db.prepare(`
    SELECT s.*, u.name as mentor_name, mp.company as mentor_company,
           sf.rating as feedback_rating, sf.feedback_text
    FROM mentoring_sessions s
    JOIN users u ON s.mentor_id = u.id
    JOIN mentor_profiles mp ON u.id = mp.user_id
    LEFT JOIN session_feedback sf ON s.id = sf.session_id
    WHERE s.student_id = ?
    ORDER BY s.session_date DESC, s.start_time DESC
    LIMIT 5
  `).all(studentId);

  // Student goals
  const goals = db.prepare(`
    SELECT * FROM mentoring_goals 
    WHERE student_id = ? 
    ORDER BY created_at DESC
  `).all(studentId);

  // Notifications
  const notifications = db.prepare(`
    SELECT * FROM notifications 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT 6
  `).all(studentId);

  // Announcements
  const announcements = db.prepare(`
    SELECT * FROM announcements 
    WHERE target_audience IN ('all', 'students') 
    ORDER BY created_at DESC 
    LIMIT 3
  `).all();

  // Curated Resources
  const resources = db.prepare(`
    SELECT * FROM resources 
    ORDER BY is_college_official DESC, created_at DESC 
    LIMIT 4
  `).all();

  // Student Match Requests
  const matchRequests = db.prepare(`
    SELECT r.*, u.name as mentor_name, u.email as mentor_email,
           mp.company as mentor_company, mp.job_role as mentor_job_role,
           mp.department as mentor_department, mp.graduation_year as mentor_grad_year
    FROM mentor_match_requests r
    JOIN users u ON r.mentor_id = u.id
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE r.student_id = ?
    ORDER BY r.created_at DESC
  `).all(studentId);

  res.json({
    student: user,
    assignedMentor: assignment || null,
    mentorAssignmentPending: !assignment,
    pendingMessage: !assignment 
      ? "Your mentor assignment is pending. The coordinator will update you once a mentor is assigned." 
      : null,
    matchRequests,
    nextSession: nextSession || null,
    recentSessions,
    goals,
    notifications,
    announcements,
    resources,
    notificationCounts: getStudentNotificationCounts(studentId)
  });
});

// Real-Time Unseen Notification Counts for Student Sidebar Badges
router.get('/notification-counts', (req, res) => {
  const counts = getStudentNotificationCounts(req.user.id);
  res.json({ counts, totalUnseen: counts.totalUnseen });
});

// Mark Section Records as Seen (Clears Corresponding Student Notification Count in Database)
router.post('/notifications/mark-seen', (req, res) => {
  const { category } = req.body || {};
  const counts = markStudentRecordsSeen(req.user.id, category || 'all');
  res.json({ success: true, counts, totalUnseen: counts.totalUnseen });
});

// 1b. Student Mentorship Match Requests
router.get('/match-requests', (req, res) => {
  const studentId = req.user.id;
  const matchRequests = db.prepare(`
    SELECT r.*, u.name as mentor_name, u.email as mentor_email,
           mp.company as mentor_company, mp.job_role as mentor_job_role,
           mp.department as mentor_department, mp.graduation_year as mentor_grad_year
    FROM mentor_match_requests r
    JOIN users u ON r.mentor_id = u.id
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE r.student_id = ?
    ORDER BY r.created_at DESC
  `).all(studentId);

  res.json({ matchRequests });
});

router.post('/match-requests', async (req, res) => {
  const studentId = req.user.id;
  const { mentor_id, message } = req.body;

  if (!mentor_id) {
    return res.status(400).json({ error: 'Please specify the mentor to request.' });
  }

  // 0. Enforce faculty-based student verification requirement
  const studentProfile = db.prepare('SELECT verification_status, department FROM student_profiles WHERE user_id = ?').get(studentId);
  if (!studentProfile || studentProfile.verification_status !== 'Verified') {
    return res.status(403).json({
      error: `Your student profile status is "${studentProfile?.verification_status || 'Unverified'}". Only faculty-verified students are permitted to submit mentor match requests. Please check with your department coordinator.`
    });
  }

  // 1. Verify student does not already have an active mentor assignment
  const activeAssignment = db.prepare(`
    SELECT ma.*, u.name as mentor_name 
    FROM mentor_assignments ma 
    JOIN users u ON ma.mentor_id = u.id 
    WHERE ma.student_id = ? AND ma.status = 'active'
  `).get(studentId);

  if (activeAssignment) {
    return res.status(400).json({
      error: `You are already actively matched with mentor ${activeAssignment.mentor_name}. Each student can have only one active primary mentor.`
    });
  }

  // 2. Verify mentor exists, is approved, and active
  const mentor = db.prepare(`
    SELECT u.id, u.name, u.email, mp.max_mentees, mp.approval_status
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.id = ? AND u.role = 'mentor' AND u.status = 'active'
  `).get(mentor_id);

  if (!mentor) {
    return res.status(404).json({ error: 'Selected mentor not found or inactive.' });
  }

  if (mentor.approval_status !== 'approved') {
    return res.status(400).json({ error: 'This mentor is currently pending administrative verification.' });
  }

  // 3. Enforce mentor capacity limit (max 3 mentees)
  const activeMenteeCount = db.prepare(`
    SELECT COUNT(*) as count 
    FROM mentor_assignments 
    WHERE mentor_id = ? AND status = 'active'
  `).get(mentor_id).count;

  const defaultCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);
  const maxMentees = mentor.max_mentees || defaultCapacity;
  if (activeMenteeCount >= maxMentees) {
    return res.status(400).json({
      error: `This mentor is currently at maximum capacity (${activeMenteeCount}/${maxMentees} active mentees). Please select another mentor.`
    });
  }

  // 4. Prevent duplicate Pending requests to the same mentor
  const existingPending = db.prepare(`
    SELECT id FROM mentor_match_requests 
    WHERE student_id = ? AND mentor_id = ? AND status = 'Pending'
  `).get(studentId, mentor_id);

  if (existingPending) {
    return res.status(409).json({
      error: 'You already have a pending mentorship request submitted to this mentor.'
    });
  }

  // 5. Create request record
  try {
    const result = db.prepare(`
      INSERT INTO mentor_match_requests (student_id, mentor_id, status, message)
      VALUES (?, ?, 'Pending', ?)
    `).run(studentId, mentor_id, message ? message.trim() : '');

    const newRequestId = result.lastInsertRowid;

    const studentUser = db.prepare('SELECT name FROM users WHERE id = ?').get(studentId);
    const mentorRecord = db.prepare(`
      SELECT u.name, u.email, mp.personal_email 
      FROM users u 
      LEFT JOIN mentor_profiles mp ON u.id = mp.user_id 
      WHERE u.id = ?
    `).get(mentor_id);

    createNotification(
      mentor_id,
      'New Mentorship Match Request',
      `${studentUser?.name || 'A student'} sent you a mentorship match request. Review their profile and respond in your Mentor Portal.`,
      'info'
    );

    // Automatic Mentor Request Email Notification to Alumni's Personal Email
    const targetAlumniEmail = mentorRecord?.personal_email || mentorRecord?.email;
    if (targetAlumniEmail) {
      try {
        await recordAndDispatchNotification(db, {
          notificationType: 'request_received',
          requestId: newRequestId,
          recipientUserId: mentor_id,
          recipientEmail: targetAlumniEmail,
          sendFn: () => sendMentorRequestNotification({
            toEmail: targetAlumniEmail,
            alumniName: mentorRecord?.name || 'Alumnus Mentor',
            studentName: studentUser?.name || 'Student Mentee',
            studentDepartment: studentProfile.department || 'Engineering',
            requestId: newRequestId
          })
        });
      } catch (notifyErr) {
        console.error('[Notification Dispatch Error]', notifyErr);
        // Non-blocking: database mentorship record remains intact
      }
    }

    res.status(201).json({
      message: 'Mentorship request sent successfully.',
      requestId: newRequestId
    });
  } catch (err) {
    console.error('Match request error:', err);
    res.status(500).json({ error: 'Failed to submit mentorship request.' });
  }
});

// 2. All Sessions List
router.get('/sessions', (req, res) => {
  const studentId = req.user.id;
  const sessions = db.prepare(`
    SELECT s.*, u.name as mentor_name, u.email as mentor_email,
           mp.company as mentor_company, mp.job_role as mentor_job_role,
           sf.id as feedback_id, sf.rating as feedback_rating, sf.feedback_text, sf.key_takeaways
    FROM mentoring_sessions s
    JOIN users u ON s.mentor_id = u.id
    JOIN mentor_profiles mp ON u.id = mp.user_id
    LEFT JOIN session_feedback sf ON s.id = sf.session_id
    WHERE s.student_id = ?
    ORDER BY s.session_date DESC, s.start_time DESC
  `).all(studentId);

  res.json({ sessions });
});

// 3. Request / Schedule a Session
router.post('/sessions', (req, res) => {
  const studentId = req.user.id;
  const { session_date, start_time, end_time, meeting_mode, session_topic, agenda } = req.body;

  if (!session_date || !start_time || !end_time || !meeting_mode || !session_topic) {
    return res.status(400).json({ error: 'Please fill in date, time, mode, and session topic.' });
  }

  // Validate 12-hour time format and ensure end time is later than start time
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

  const startMin = parse12HourToMinutes(start_time);
  const endMin = parse12HourToMinutes(end_time);
  if (startMin !== null && endMin !== null && endMin <= startMin) {
    return res.status(400).json({ error: 'End time must be later than start time.' });
  }

  // Get active mentor
  const assignment = db.prepare(`
    SELECT mentor_id FROM mentor_assignments 
    WHERE student_id = ? AND status = 'active'
  `).get(studentId);

  if (!assignment) {
    return res.status(400).json({ 
      error: 'Cannot schedule session: Your mentor assignment is pending. You can only request sessions after a mentor is assigned.' 
    });
  }

  const mentorId = assignment.mentor_id;

  // Fetch mentor's default meeting link if online/hybrid
  const mentorProf = db.prepare('SELECT meeting_link FROM mentor_profiles WHERE user_id = ?').get(mentorId);
  const meetingLink = mentorProf ? mentorProf.meeting_link : '';

  try {
    const result = db.prepare(`
      INSERT INTO mentoring_sessions (
        student_id, mentor_id, session_date, start_time, end_time,
        meeting_mode, meeting_link, session_topic, agenda, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Requested')
    `).run(
      studentId,
      mentorId,
      session_date,
      start_time,
      end_time,
      meeting_mode,
      meetingLink,
      session_topic.trim(),
      agenda ? agenda.trim() : ''
    );

    createNotification(
      mentorId,
      'New Mentoring Session Request',
      `Your mentee has requested a session on "${session_topic}" on ${session_date} at ${start_time}.`,
      'info'
    );

    res.status(201).json({
      message: 'Session requested successfully! Your mentor will review and confirm.',
      sessionId: result.lastInsertRowid
    });
  } catch (err) {
    console.error('Session request error:', err);
    res.status(500).json({ error: 'Failed to request mentoring session.' });
  }
});

// 4. Cancel a Session
router.post('/sessions/:id/cancel', (req, res) => {
  const studentId = req.user.id;
  const sessionId = req.params.id;
  const { reason } = req.body;

  const session = db.prepare('SELECT * FROM mentoring_sessions WHERE id = ? AND student_id = ?').get(sessionId, studentId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  if (session.status === 'Completed') {
    return res.status(400).json({ error: 'Cannot cancel an already completed session.' });
  }

  db.prepare(`
    UPDATE mentoring_sessions 
    SET status = 'Cancelled', decline_reason = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(reason || 'Cancelled by student', sessionId);

  createNotification(
    session.mentor_id,
    'Mentoring Session Cancelled',
    `Session on "${session.session_topic}" scheduled for ${session.session_date} was cancelled by the student.`,
    'warning'
  );

  res.json({ message: 'Session cancelled successfully.' });
});

// 5. Submit Session Feedback
router.post('/sessions/:id/feedback', (req, res) => {
  const studentId = req.user.id;
  const sessionId = req.params.id;
  const { rating, feedback_text, key_takeaways } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Please provide a valid rating between 1 and 5 stars.' });
  }
  if (!feedback_text || feedback_text.trim().length < 5) {
    return res.status(400).json({ error: 'Please provide meaningful feedback about your session.' });
  }

  const session = db.prepare('SELECT * FROM mentoring_sessions WHERE id = ? AND student_id = ?').get(sessionId, studentId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  // Ensure feedback is not submitted twice
  const existingFeedback = db.prepare('SELECT id FROM session_feedback WHERE session_id = ?').get(sessionId);
  if (existingFeedback) {
    return res.status(409).json({ error: 'Feedback has already been submitted for this session.' });
  }

  try {
    db.prepare(`
      INSERT INTO session_feedback (session_id, student_id, mentor_id, rating, feedback_text, key_takeaways)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      sessionId,
      studentId,
      session.mentor_id,
      rating,
      feedback_text.trim(),
      key_takeaways ? key_takeaways.trim() : ''
    );

    // If session was not marked completed, mark it completed
    if (session.status !== 'Completed') {
      db.prepare("UPDATE mentoring_sessions SET status = 'Completed', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(sessionId);
    }

    createNotification(
      session.mentor_id,
      'New Session Feedback Received',
      `Your mentee submitted feedback (${rating}/5 stars) for the session "${session.session_topic}".`,
      'success'
    );

    res.json({ message: 'Feedback submitted successfully. Thank you for contributing to program quality!' });
  } catch (err) {
    console.error('Feedback submission error:', err);
    res.status(500).json({ error: 'Failed to record feedback.' });
  }
});

// 6. Goals Management
router.get('/goals', (req, res) => {
  const goals = db.prepare('SELECT * FROM mentoring_goals WHERE student_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ goals });
});

router.post('/goals', (req, res) => {
  const studentId = req.user.id;
  const { title, category, target_date } = req.body;

  if (!title || !category) {
    return res.status(400).json({ error: 'Please provide goal title and category.' });
  }

  const result = db.prepare(`
    INSERT INTO mentoring_goals (student_id, title, category, target_date, progress_percentage, status)
    VALUES (?, ?, ?, ?, 0, 'In Progress')
  `).run(studentId, title.trim(), category, target_date || null);

  res.status(201).json({ message: 'Goal created successfully!', goalId: result.lastInsertRowid });
});

router.put('/goals/:id', (req, res) => {
  const studentId = req.user.id;
  const goalId = req.params.id;
  const { progress_percentage, status } = req.body;

  const goal = db.prepare('SELECT id FROM mentoring_goals WHERE id = ? AND student_id = ?').get(goalId, studentId);
  if (!goal) {
    return res.status(404).json({ error: 'Goal not found.' });
  }

  const newProgress = progress_percentage !== undefined ? Math.min(100, Math.max(0, parseInt(progress_percentage, 10))) : 0;
  const newStatus = newProgress === 100 ? 'Completed' : (status || 'In Progress');

  db.prepare(`
    UPDATE mentoring_goals 
    SET progress_percentage = ?, status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(newProgress, newStatus, goalId);

  res.json({ message: 'Goal updated successfully.' });
});

router.delete('/goals/:id', (req, res) => {
  const studentId = req.user.id;
  const goalId = req.params.id;

  db.prepare('DELETE FROM mentoring_goals WHERE id = ? AND student_id = ?').run(goalId, studentId);
  res.json({ message: 'Goal removed.' });
});

// 7. Update Student Profile
router.put('/profile', (req, res) => {
  const studentId = req.user.id;
  const { phone, personal_email, career_interests, skills_to_develop, mentoring_goals, preferred_language, preferred_meeting_mode } = req.body;

  db.prepare(`
    UPDATE student_profiles
    SET phone = ?, personal_email = ?, career_interests = ?, skills_to_develop = ?,
        mentoring_goals = ?, preferred_language = ?, preferred_meeting_mode = ?
    WHERE user_id = ?
  `).run(
    phone || '',
    personal_email || '',
    career_interests || '',
    skills_to_develop || '',
    mentoring_goals || '',
    preferred_language || 'English',
    preferred_meeting_mode || 'Hybrid',
    studentId
  );

  const updatedUser = getUserWithProfile(studentId);
  res.json({ message: 'Profile updated successfully!', user: updatedUser });
});

// 8. Student Learning Resources (Student Portal Exclusive Access)
router.get('/resources', (req, res) => {
  const { category, search } = req.query;
  let sql = 'SELECT * FROM resources WHERE 1=1';
  const params = [];

  if (category && category !== 'all' && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }

  if (search && search.trim()) {
    sql += ' AND (title LIKE ? OR description LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term);
  }

  sql += ' ORDER BY is_college_official DESC, created_at DESC';

  const resources = db.prepare(sql).all(...params);
  res.json({ resources });
});

// 9. Resubmit Student Profile for Faculty Review
router.put('/resubmit-verification', (req, res) => {
  const studentId = req.user.id;
  const {
    student_id, department, academic_year, section, phone,
    personal_email, career_interests, skills_to_develop, mentoring_goals
  } = req.body;

  const current = db.prepare('SELECT verification_status, department FROM student_profiles WHERE user_id = ?').get(studentId);
  if (!current) {
    return res.status(404).json({ error: 'Student profile not found.' });
  }

  const assignedSection = (section && String(section).trim()) ? String(section).trim().toUpperCase() : null;

  db.prepare(`
    UPDATE student_profiles
    SET student_id = COALESCE(?, student_id),
        department = COALESCE(?, department),
        academic_year = COALESCE(?, academic_year),
        section = COALESCE(?, section),
        phone = COALESCE(?, phone),
        personal_email = COALESCE(?, personal_email),
        career_interests = COALESCE(?, career_interests),
        skills_to_develop = COALESCE(?, skills_to_develop),
        mentoring_goals = COALESCE(?, mentoring_goals),
        verification_status = 'Pending',
        rejection_reason = NULL,
        verified_by = NULL,
        verified_at = NULL
    WHERE user_id = ?
  `).run(
    student_id ? student_id.trim() : null,
    department || null,
    academic_year || null,
    assignedSection,
    phone || null,
    personal_email ? personal_email.trim().toLowerCase() : null,
    career_interests ? career_interests.trim() : null,
    skills_to_develop ? skills_to_develop.trim() : null,
    mentoring_goals ? mentoring_goals.trim() : null,
    studentId
  );

  db.prepare("UPDATE users SET status = 'pending', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(studentId);

  // Log in verification history
  db.prepare(`
    INSERT INTO student_verification_history (student_id, previous_status, new_status, reviewed_by, notes)
    VALUES (?, ?, 'Pending', NULL, 'Student corrected details and resubmitted profile for faculty verification')
  `).run(studentId, current.verification_status);

  const updatedUser = getUserWithProfile(studentId);
  res.json({
    message: 'Profile updated and resubmitted for faculty verification successfully!',
    user: updatedUser
  });
});

// 10. MENTOR CHANGE REQUESTS (FEATURE 4)
router.get('/mentor-change-requests/current', (req, res) => {
  const studentId = req.user.id;
  const currentRequest = db.prepare(`
    SELECT mcr.*,
           m.name as mentor_name, mp.company as mentor_company, mp.job_role as mentor_job_role
    FROM mentor_change_requests mcr
    JOIN users m ON mcr.current_mentor_id = m.id
    LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE mcr.student_id = ?
    ORDER BY mcr.created_at DESC
    LIMIT 1
  `).get(studentId);

  res.json({ changeRequest: currentRequest || null });
});

router.post('/mentor-change-requests', (req, res) => {
  const studentId = req.user.id;
  const { reason, additional_details } = req.body;

  if (!reason || !reason.trim()) {
    return res.status(400).json({ error: 'Please select a valid reason for requesting a mentor change.' });
  }

  // 1. Must have an active mentor assignment
  const activeAssignment = db.prepare(`
    SELECT * FROM mentor_assignments WHERE student_id = ? AND status = 'active'
  `).get(studentId);

  if (!activeAssignment) {
    return res.status(400).json({ error: 'You do not have an active primary mentor assignment to change.' });
  }

  // 2. Cannot have more than one active pending change request
  const existingPending = db.prepare(`
    SELECT id FROM mentor_change_requests WHERE student_id = ? AND status = 'Pending'
  `).get(studentId);

  if (existingPending) {
    return res.status(409).json({ error: 'You already have an active mentor change request pending review.' });
  }

  const validReasons = [
    'Communication difficulties',
    'Schedule or availability issues',
    'Different mentoring goals',
    'Other'
  ];

  const trimmedReason = reason.trim();
  const safeReason = validReasons.includes(trimmedReason) ? trimmedReason : 'Other';

  const result = db.prepare(`
    INSERT INTO mentor_change_requests (student_id, assignment_id, current_mentor_id, reason, additional_details, status)
    VALUES (?, ?, ?, ?, ?, 'Pending')
  `).run(
    studentId,
    activeAssignment.id,
    activeAssignment.mentor_id,
    safeReason,
    additional_details ? additional_details.trim().slice(0, 1000) : null
  );

  createNotification(
    studentId,
    'Mentor Change Request Submitted',
    `Your request to change mentor ("${safeReason}") has been received and is pending departmental review. Your current mentor connection remains active in the interim.`,
    'info'
  );

  const createdRequest = db.prepare(`
    SELECT mcr.*, m.name as mentor_name
    FROM mentor_change_requests mcr
    JOIN users m ON mcr.current_mentor_id = m.id
    WHERE mcr.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json({
    message: 'Mentor change request submitted successfully. It will be reviewed by your departmental coordinator or administrator.',
    changeRequest: createdRequest
  });
});

router.put('/mentor-change-requests/:id/cancel', (req, res) => {
  const studentId = req.user.id;
  const requestId = req.params.id;

  const request = db.prepare(`
    SELECT * FROM mentor_change_requests WHERE id = ? AND student_id = ?
  `).get(requestId, studentId);

  if (!request) {
    return res.status(404).json({ error: 'Mentor change request not found.' });
  }

  if (request.status !== 'Pending') {
    return res.status(400).json({ error: `Cannot cancel a request that has already been ${request.status.toLowerCase()}.` });
  }

  db.prepare(`
    UPDATE mentor_change_requests 
    SET status = 'Cancelled', responded_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(requestId);

  res.json({ message: 'Mentor change request has been cancelled.' });
});

// 11. MENTOR FEEDBACK (FEATURE 5)
router.get('/mentor-feedback', (req, res) => {
  const studentId = req.user.id;

  // Check active assignment
  const activeAssignment = db.prepare(`
    SELECT * FROM mentor_assignments WHERE student_id = ? AND status = 'active'
  `).get(studentId);

  if (!activeAssignment) {
    return res.json({ feedback: null });
  }

  const feedback = db.prepare(`
    SELECT mf.*, m.name as mentor_name
    FROM mentor_feedback mf
    JOIN users m ON mf.mentor_id = m.id
    WHERE mf.student_id = ? AND mf.assignment_id = ?
  `).get(studentId, activeAssignment.id);

  res.json({ feedback: feedback || null });
});

router.post('/mentor-feedback', (req, res) => {
  const studentId = req.user.id;
  const { rating, comment } = req.body;

  const parsedRating = parseInt(rating, 10);
  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return res.status(400).json({ error: 'Please provide a valid star rating between 1 and 5.' });
  }

  // Verify active assignment
  const activeAssignment = db.prepare(`
    SELECT ma.*, u.name as mentor_name
    FROM mentor_assignments ma
    JOIN users u ON ma.mentor_id = u.id
    WHERE ma.student_id = ? AND ma.status = 'active'
  `).get(studentId);

  if (!activeAssignment) {
    return res.status(400).json({ error: 'Feedback can only be submitted for your currently assigned active mentor.' });
  }

  const safeComment = comment ? String(comment).trim().slice(0, 1000) : '';

  db.prepare(`
    INSERT INTO mentor_feedback (assignment_id, student_id, mentor_id, rating, comment)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(assignment_id, student_id) DO UPDATE SET
      rating = excluded.rating,
      comment = excluded.comment,
      updated_at = CURRENT_TIMESTAMP
  `).run(
    activeAssignment.id,
    studentId,
    activeAssignment.mentor_id,
    parsedRating,
    safeComment
  );

  createNotification(
    activeAssignment.mentor_id,
    'Mentee Feedback Received',
    `Your mentee has shared mentoring feedback (${parsedRating}/5 stars).`,
    'info'
  );

  const savedFeedback = db.prepare(`
    SELECT mf.*, m.name as mentor_name
    FROM mentor_feedback mf
    JOIN users m ON mf.mentor_id = m.id
    WHERE mf.student_id = ? AND mf.assignment_id = ?
  `).get(studentId, activeAssignment.id);

  res.json({
    message: 'Thank you! Your mentor feedback has been recorded successfully.',
    feedback: savedFeedback
  });
});

export default router;
