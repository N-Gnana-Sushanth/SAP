import express from 'express';
import { 
  db, 
  createNotification, 
  getSetting, 
  getMentorNotificationCounts, 
  markMentorRecordsSeen 
} from '../db.js';
import { authenticateToken, requireRole } from '../auth.js';
import { getUserWithProfile } from './authRoutes.js';
import { sendMentorRequestAcceptedNotification, recordAndDispatchNotification } from '../services/emailService.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('mentor'));

// 1. Mentor Dashboard Data
router.get('/dashboard', (req, res) => {
  const mentorId = req.user.id;
  const user = getUserWithProfile(mentorId);

  // Assigned Mentees (Enforces privacy: only mentees assigned to THIS mentor)
  const mentees = db.prepare(`
    SELECT u.id as student_id, u.name as student_name, u.email as student_email,
           sp.student_id as student_roll, sp.department, sp.academic_year,
           sp.career_interests, sp.skills_to_develop, sp.mentoring_goals,
           sp.phone, sp.preferred_meeting_mode, ma.assigned_at, ma.notes as assignment_notes
    FROM mentor_assignments ma
    JOIN users u ON ma.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE ma.mentor_id = ? AND ma.status = 'active'
    ORDER BY ma.assigned_at DESC
  `).all(mentorId);

  // Pending session requests
  const pendingRequests = db.prepare(`
    SELECT s.*, u.name as student_name, u.email as student_email,
           sp.department as student_department, sp.academic_year
    FROM mentoring_sessions s
    JOIN users u ON s.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE s.mentor_id = ? AND s.status = 'Requested'
    ORDER BY s.session_date ASC, s.start_time ASC
  `).all(mentorId);

  // Upcoming confirmed sessions
  const upcomingSessions = db.prepare(`
    SELECT s.*, u.name as student_name, u.email as student_email,
           sp.department as student_department
    FROM mentoring_sessions s
    JOIN users u ON s.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE s.mentor_id = ? AND s.status = 'Accepted' AND s.session_date >= date('now')
    ORDER BY s.session_date ASC, s.start_time ASC
  `).all(mentorId);

  // Recent completed sessions
  const recentSessions = db.prepare(`
    SELECT s.*, u.name as student_name,
           sf.rating as feedback_rating, sf.feedback_text
    FROM mentoring_sessions s
    JOIN users u ON s.student_id = u.id
    LEFT JOIN session_feedback sf ON s.id = sf.session_id
    WHERE s.mentor_id = ? AND s.status = 'Completed'
    ORDER BY s.session_date DESC
    LIMIT 5
  `).all(mentorId);

  // Notifications
  const notifications = db.prepare(`
    SELECT * FROM notifications 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT 6
  `).all(mentorId);

  // Announcements
  const announcements = db.prepare(`
    SELECT * FROM announcements 
    WHERE target_audience IN ('all', 'mentors') 
    ORDER BY created_at DESC 
    LIMIT 3
  `).all();

  // Incoming Match Requests from students
  const incomingMatchRequests = db.prepare(`
    SELECT r.*, u.name as student_name, u.email as student_email,
           sp.student_id as student_roll, sp.personal_email as student_personal_email,
           sp.phone as student_phone, sp.department as student_department,
           sp.academic_year as student_academic_year,
           sp.career_interests as student_career_interests,
           sp.skills_to_develop as student_skills_to_develop,
           sp.mentoring_goals as student_mentoring_goals,
           sp.preferred_meeting_mode as student_meeting_mode
    FROM mentor_match_requests r
    JOIN users u ON r.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE r.mentor_id = ?
    ORDER BY (CASE WHEN r.status = 'Pending' THEN 0 ELSE 1 END), r.created_at DESC
  `).all(mentorId);

  const pendingMatchRequestsCount = incomingMatchRequests.filter(r => r.status === 'Pending').length;

  res.json({
    mentor: user,
    approvalStatus: user.profile ? user.profile.approval_status : 'pending',
    isApproved: user.profile ? user.profile.approval_status === 'approved' : false,
    mentees,
    menteesCount: mentees.length,
    maxMentees: user.profile ? user.profile.max_mentees : 3,
    pendingRequests,
    incomingMatchRequests,
    pendingMatchRequestsCount,
    upcomingSessions,
    recentSessions,
    notifications,
    announcements,
    notificationCounts: getMentorNotificationCounts(mentorId)
  });
});

// Real-Time Unseen Notification Counts for Mentor Sidebar Badges
router.get('/notification-counts', (req, res) => {
  const counts = getMentorNotificationCounts(req.user.id);
  res.json({ counts, totalUnseen: counts.totalUnseen });
});

// Mark Section Records as Seen (Clears Corresponding Mentor Notification Count in Database)
router.post('/notifications/mark-seen', (req, res) => {
  const { category } = req.body || {};
  const counts = markMentorRecordsSeen(req.user.id, category || 'all');
  res.json({ success: true, counts, totalUnseen: counts.totalUnseen });
});

// 1b. Incoming Mentorship Match Requests
router.get('/match-requests', (req, res) => {
  const mentorId = req.user.id;
  const matchRequests = db.prepare(`
    SELECT r.*, u.name as student_name, u.email as student_email,
           sp.student_id as student_roll, sp.personal_email as student_personal_email,
           sp.phone as student_phone, sp.department as student_department,
           sp.academic_year as student_academic_year,
           sp.career_interests as student_career_interests,
           sp.skills_to_develop as student_skills_to_develop,
           sp.mentoring_goals as student_mentoring_goals,
           sp.preferred_meeting_mode as student_meeting_mode
    FROM mentor_match_requests r
    JOIN users u ON r.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE r.mentor_id = ?
    ORDER BY (CASE WHEN r.status = 'Pending' THEN 0 ELSE 1 END), r.created_at DESC
  `).all(mentorId);

  res.json({ matchRequests });
});

// 1c. Respond to Mentorship Match Request (Accept or Reject)
router.put('/match-requests/:id/respond', async (req, res) => {
  const mentorId = req.user.id;
  const requestId = req.params.id;
  const { action } = req.body; // 'accept' | 'reject'

  if (!['accept', 'reject'].includes(action)) {
    return res.status(400).json({ error: "Action must be 'accept' or 'reject'." });
  }

  const request = db.prepare(`
    SELECT r.*, u.name as student_name 
    FROM mentor_match_requests r
    JOIN users u ON r.student_id = u.id
    WHERE r.id = ? AND r.mentor_id = ?
  `).get(requestId, mentorId);

  if (!request) {
    return res.status(404).json({ error: 'Mentorship request not found.' });
  }

  if (request.status !== 'Pending') {
    return res.status(400).json({ error: `Request has already been ${request.status.toLowerCase()}.` });
  }

  const mentor = getUserWithProfile(mentorId);

  if (mentor.profile && mentor.profile.approval_status !== 'approved') {
    return res.status(403).json({
      error: 'Your mentor application is currently pending verification. Only approved alumni mentors can accept or manage match requests.'
    });
  }

  if (action === 'accept') {
    // 1. Check mentor capacity limit (max 3 mentees)
    const activeMenteesCount = db.prepare(`
      SELECT COUNT(*) as count 
      FROM mentor_assignments 
      WHERE mentor_id = ? AND status = 'active'
    `).get(mentorId).count;

    const defaultCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);
    const maxMentees = mentor.profile ? (mentor.profile.max_mentees || defaultCapacity) : defaultCapacity;
    if (activeMenteesCount >= maxMentees) {
      return res.status(400).json({
        error: `Capacity limit reached: You currently have ${activeMenteesCount}/${maxMentees} active mentees. You cannot accept more mentees.`
      });
    }

    // 2. Check student does not already have an active mentor
    const existingStudentAssignment = db.prepare(`
      SELECT * FROM mentor_assignments 
      WHERE student_id = ? AND status = 'active'
    `).get(request.student_id);

    if (existingStudentAssignment) {
      db.prepare(`
        UPDATE mentor_match_requests 
        SET status = 'Rejected', responded_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(requestId);

      return res.status(409).json({
        error: 'Student already has another active mentor assigned.'
      });
    }

    // 3. Mark request accepted and create active assignment
    db.prepare(`
      UPDATE mentor_match_requests 
      SET status = 'Accepted', responded_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(requestId);

    const assignmentRes = db.prepare(`
      INSERT INTO mentor_assignments (student_id, mentor_id, assigned_by, status, notes)
      VALUES (?, ?, ?, 'active', 'Accepted match request by mentor')
    `).run(request.student_id, mentorId, mentorId);

    // Reject any other pending match requests for this student since student now has an active mentor
    db.prepare(`
      UPDATE mentor_match_requests 
      SET status = 'Rejected', responded_at = CURRENT_TIMESTAMP 
      WHERE student_id = ? AND id != ? AND status = 'Pending'
    `).run(request.student_id, requestId);

    createNotification(
      request.student_id,
      'Mentorship Request Accepted!',
      `Congratulations! ${mentor.name} has accepted your mentorship request. You are now officially matched. You can view their schedule and book sessions.`,
      'success'
    );

    // Automatic Student Email Notification on Mentor Acceptance
    const studentUser = db.prepare('SELECT u.name, u.email FROM users u WHERE u.id = ?').get(request.student_id);
    if (studentUser && studentUser.email) {
      try {
        await recordAndDispatchNotification(db, {
          notificationType: 'request_accepted',
          requestId: parseInt(requestId, 10),
          recipientUserId: request.student_id,
          recipientEmail: studentUser.email,
          sendFn: () => sendMentorRequestAcceptedNotification({
            toEmail: studentUser.email,
            studentName: studentUser.name || 'Student Mentee',
            alumniName: mentor.name || 'Alumnus Mentor',
            alumniDepartment: mentor.profile?.department || '',
            requestId: parseInt(requestId, 10)
          })
        });
      } catch (notifyErr) {
        console.error('[Notification Dispatch Error on Acceptance]', notifyErr);
        // Non-blocking: database mentorship record remains intact
      }
    }

    return res.json({
      message: `Mentorship match confirmed! ${request.student_name} is now your active mentee.`
    });

  } else {
    // Action is 'reject'
    db.prepare(`
      UPDATE mentor_match_requests 
      SET status = 'Rejected', responded_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(requestId);

    createNotification(
      request.student_id,
      'Mentorship Request Update',
      `${mentor.name} was unable to accept your mentorship match request at this time. You may explore and request other available alumni mentors.`,
      'info'
    );

    return res.json({ message: 'Mentorship request declined.' });
  }
});

// 2. Assigned Mentees List & Their Goals
router.get('/mentees', (req, res) => {
  const mentorId = req.user.id;

  const mentees = db.prepare(`
    SELECT u.id as student_id, u.name as student_name, u.email as student_email,
           sp.student_id as student_roll, sp.department, sp.academic_year,
           sp.career_interests, sp.skills_to_develop, sp.mentoring_goals,
           sp.phone, sp.preferred_meeting_mode, ma.assigned_at
    FROM mentor_assignments ma
    JOIN users u ON ma.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE ma.mentor_id = ? AND ma.status = 'active'
    ORDER BY ma.assigned_at DESC
  `).all(mentorId);

  // Attach each mentee's active goals
  for (const m of mentees) {
    m.goals = db.prepare(`
      SELECT * FROM mentoring_goals 
      WHERE student_id = ? 
      ORDER BY created_at DESC
    `).all(m.student_id);

    m.sessionHistory = db.prepare(`
      SELECT id, session_date, start_time, session_topic, status
      FROM mentoring_sessions
      WHERE mentor_id = ? AND student_id = ?
      ORDER BY session_date DESC
      LIMIT 3
    `).all(mentorId, m.student_id);
  }

  res.json({ mentees });
});

// 3. All Mentor Sessions
router.get('/sessions', (req, res) => {
  const mentorId = req.user.id;

  const sessions = db.prepare(`
    SELECT s.*, u.name as student_name, u.email as student_email,
           sp.department as student_department, sp.academic_year,
           sf.id as feedback_id, sf.rating as feedback_rating, sf.feedback_text, sf.key_takeaways
    FROM mentoring_sessions s
    JOIN users u ON s.student_id = u.id
    JOIN student_profiles sp ON u.id = sp.user_id
    LEFT JOIN session_feedback sf ON s.id = sf.session_id
    WHERE s.mentor_id = ?
    ORDER BY s.session_date DESC, s.start_time DESC
  `).all(mentorId);

  res.json({ sessions });
});

// 4. Respond to Session Request (Accept or Decline)
router.put('/sessions/:id/respond', (req, res) => {
  const mentorId = req.user.id;
  const sessionId = req.params.id;
  const { action, meeting_link, decline_reason } = req.body; // action: 'accept' | 'decline'

  const session = db.prepare('SELECT * FROM mentoring_sessions WHERE id = ? AND mentor_id = ?').get(sessionId, mentorId);
  if (!session) {
    return res.status(404).json({ error: 'Session request not found.' });
  }

  if (action === 'accept') {
    const finalMeetingLink = meeting_link || session.meeting_link || 'https://meet.google.com';
    db.prepare(`
      UPDATE mentoring_sessions 
      SET status = 'Accepted', meeting_link = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(finalMeetingLink, sessionId);

    createNotification(
      session.student_id,
      'Session Request Accepted!',
      `Your mentor accepted your session on "${session.session_topic}" scheduled for ${session.session_date} at ${session.start_time}.`,
      'success'
    );

    res.json({ message: 'Session request accepted successfully.' });
  } else if (action === 'decline') {
    db.prepare(`
      UPDATE mentoring_sessions 
      SET status = 'Declined', decline_reason = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(decline_reason || 'Mentor is unavailable at the requested time.', sessionId);

    createNotification(
      session.student_id,
      'Session Request Declined',
      `Your mentor was unable to accept the session on ${session.session_date}. Reason: ${decline_reason || 'Scheduling conflict'}. Please propose another time.`,
      'warning'
    );

    res.json({ message: 'Session request declined.' });
  } else {
    res.status(400).json({ error: "Invalid action. Use 'accept' or 'decline'." });
  }
});

// 5. Complete Session & Log Notes
router.put('/sessions/:id/complete', (req, res) => {
  const mentorId = req.user.id;
  const sessionId = req.params.id;
  const { mentor_notes, action_items } = req.body;

  const session = db.prepare('SELECT * FROM mentoring_sessions WHERE id = ? AND mentor_id = ?').get(sessionId, mentorId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  db.prepare(`
    UPDATE mentoring_sessions 
    SET status = 'Completed', mentor_notes = ?, action_items = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(mentor_notes || '', action_items || '', sessionId);

  createNotification(
    session.student_id,
    'Session Completed & Action Items Logged',
    `Your mentor recorded notes and follow-up action items for "${session.session_topic}". Please submit your session feedback!`,
    'info'
  );

  res.json({ message: 'Session marked as completed. Mentoring notes and action items recorded.' });
});

// 6. Manage Availability
router.put('/availability', (req, res) => {
  const mentorId = req.user.id;
  const { availability_schedule, meeting_link } = req.body;

  db.prepare(`
    UPDATE mentor_profiles 
    SET availability_schedule = ?, meeting_link = ?
    WHERE user_id = ?
  `).run(availability_schedule || '', meeting_link || '', mentorId);

  res.json({ message: 'Availability schedule updated successfully.' });
});

// 7. Share Learning Resource
router.post('/resources', (req, res) => {
  const mentorId = req.user.id;
  const { title, category, description, url } = req.body;

  if (!title || !description || !url) {
    return res.status(400).json({ error: 'Please provide resource title, description, and URL.' });
  }

  const result = db.prepare(`
    INSERT INTO resources (title, category, description, url, shared_by_user_id, is_college_official)
    VALUES (?, ?, ?, ?, ?, 0)
  `).run(title.trim(), category || 'Technical Skills', description.trim(), url.trim(), mentorId);

  // Notify assigned mentees
  const mentees = db.prepare("SELECT student_id FROM mentor_assignments WHERE mentor_id = ? AND status = 'active'").all(mentorId);
  for (const m of mentees) {
    createNotification(
      m.student_id,
      'New Resource Shared by Mentor',
      `Your mentor shared a new learning resource: "${title}".`,
      'info'
    );
  }

  res.status(201).json({ message: 'Resource shared with your mentees successfully!', resourceId: result.lastInsertRowid });
});

// 8. Update Mentor Profile
router.put('/profile', (req, res) => {
  const mentorId = req.user.id;
  const {
    company, job_role, industry, years_of_experience, employment_status, linkedin_url,
    areas_of_expertise, preferred_mentoring_topics, preferred_meeting_mode, bio,
    phone, personal_email, professional_email
  } = req.body;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Validate personal email (mandatory for mentors)
  if (personal_email !== undefined) {
    if (!personal_email || !personal_email.trim()) {
      return res.status(400).json({ error: 'Personal email address is mandatory for alumni mentors.' });
    }
    if (!emailRegex.test(personal_email.trim())) {
      return res.status(400).json({ error: 'Please provide a valid personal email format.' });
    }
  }

  // Validate professional email (optional, but must be valid if provided)
  if (professional_email !== undefined && professional_email && professional_email.trim()) {
    if (!emailRegex.test(professional_email.trim())) {
      return res.status(400).json({ error: 'Please provide a valid professional email format.' });
    }
  }

  db.prepare(`
    UPDATE mentor_profiles
    SET company = COALESCE(?, company),
        job_role = COALESCE(?, job_role),
        industry = COALESCE(?, industry),
        years_of_experience = COALESCE(?, years_of_experience),
        employment_status = COALESCE(?, employment_status),
        linkedin_url = COALESCE(?, linkedin_url),
        areas_of_expertise = COALESCE(?, areas_of_expertise),
        preferred_mentoring_topics = COALESCE(?, preferred_mentoring_topics),
        preferred_meeting_mode = COALESCE(?, preferred_meeting_mode),
        bio = COALESCE(?, bio),
        phone = COALESCE(?, phone),
        personal_email = COALESCE(?, personal_email),
        professional_email = COALESCE(?, professional_email)
    WHERE user_id = ?
  `).run(
    company !== undefined ? company : null,
    job_role !== undefined ? job_role : null,
    industry !== undefined ? industry : null,
    years_of_experience !== undefined ? parseInt(years_of_experience, 10) : null,
    employment_status !== undefined ? employment_status : null,
    linkedin_url !== undefined ? linkedin_url : null,
    areas_of_expertise !== undefined ? areas_of_expertise : null,
    preferred_mentoring_topics !== undefined ? preferred_mentoring_topics : null,
    preferred_meeting_mode !== undefined ? preferred_meeting_mode : null,
    bio !== undefined ? bio : null,
    phone !== undefined ? phone : null,
    personal_email !== undefined ? personal_email.trim().toLowerCase() : null,
    professional_email !== undefined ? (professional_email ? professional_email.trim().toLowerCase() : null) : null,
    mentorId
  );

  const updatedUser = getUserWithProfile(mentorId);
  res.json({ message: 'Profile updated successfully!', user: updatedUser });
});

// 9. Mentor Feedback Received (Feature 5)
router.get('/feedback', (req, res) => {
  const mentorId = req.user.id;
  try {
    const feedback = db.prepare(`
      SELECT mf.id, mf.student_id, mf.rating, mf.comment, mf.created_at, mf.updated_at,
             s.name as student_name, sp.department as student_department, sp.academic_year as student_academic_year,
             ma.assigned_at, ma.status as assignment_status
      FROM mentor_feedback mf
      JOIN users s ON mf.student_id = s.id
      LEFT JOIN student_profiles sp ON s.id = sp.user_id
      JOIN mentor_assignments ma ON mf.assignment_id = ma.id
      WHERE mf.mentor_id = ?
      ORDER BY mf.updated_at DESC
    `).all(mentorId);

    res.json({ feedback });
  } catch (err) {
    console.error('Failed to load mentor feedback:', err);
    res.status(500).json({ error: 'Failed to load feedback' });
  }
});

export default router;
