process.env.NODE_ENV = 'test';
import { app, server } from '../server/index.js';
import {
  db,
  getStudentNotificationCounts,
  markStudentRecordsSeen,
  getMentorNotificationCounts,
  markMentorRecordsSeen,
  getFacultyNotificationCounts,
  markFacultyRecordsSeen,
  getAdminNotificationCounts,
  markAdminRecordsSeen,
  createNotification
} from '../server/db.js';
import { hashPassword, generateToken } from '../server/auth.js';
import EventEmitter from 'events';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (server && server.close) {
  try { server.close(); } catch {}
}

function createMockReqRes(method, url, headers = {}, body = null) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  
  const lowerHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    lowerHeaders[k.toLowerCase()] = v;
  }
  req.headers = lowerHeaders;

  if (body) {
    req.headers['content-type'] = 'application/json';
    req.body = body;
  }
  
  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.getHeader = (k) => res.headers[k.toLowerCase()];
  
  let responseData = '';
  res.write = (chunk) => { responseData += chunk; };
  
  const promise = new Promise((resolve) => {
    res.end = (chunk) => {
      if (chunk) responseData += chunk;
      let json = null;
      try {
        json = JSON.parse(responseData);
      } catch {}
      resolve({
        ok: res.statusCode >= 200 && res.statusCode < 300,
        status: res.statusCode,
        headers: res.headers,
        contentType: res.headers['content-type'] || '',
        data: json,
        text: () => Promise.resolve(responseData)
      });
    };
  });

  app.handle(req, res);
  return promise;
}

async function runTests() {
  console.log('=================================================================');
  console.log('TEST SUITE: Immediate Notifications Across All 4 Portals');
  console.log('=================================================================\n');

  let passed = 0;
  let total = 0;

  function testAssert(condition, name) {
    total++;
    if (condition) {
      console.log(`[PASS] ${name}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name}`);
    }
  }

  try {
    // 1. Frontend Portal Real-Time Notification Inspection
    console.log('--- 1. Frontend Portal Real-Time Notification Inspection ---');
    const studentPortalCode = fs.readFileSync(path.join(__dirname, '..', 'client', 'src', 'pages', 'student', 'StudentPortal.jsx'), 'utf8');
    const mentorPortalCode = fs.readFileSync(path.join(__dirname, '..', 'client', 'src', 'pages', 'mentor', 'MentorPortal.jsx'), 'utf8');
    const facultyPortalCode = fs.readFileSync(path.join(__dirname, '..', 'client', 'src', 'pages', 'faculty', 'FacultyPortal.jsx'), 'utf8');
    const adminPortalCode = fs.readFileSync(path.join(__dirname, '..', 'client', 'src', 'pages', 'admin', 'AdminPortal.jsx'), 'utf8');

    // Student Portal checks
    testAssert(studentPortalCode.includes('/api/student/notification-counts'), 'StudentPortal fetches notification-counts');
    testAssert(studentPortalCode.includes('/api/student/notifications/mark-seen'), 'StudentPortal marks sections seen');
    testAssert(studentPortalCode.includes('setInterval') && studentPortalCode.includes('5000'), 'StudentPortal polls every 5s');
    testAssert(studentPortalCode.includes('notificationCounts.sessions'), 'StudentPortal displays dynamic session notification count');
    testAssert(!studentPortalCode.includes('recentSessions?.length : undefined'), 'StudentPortal does not show total session record counts as badge');

    // Mentor Portal checks
    testAssert(mentorPortalCode.includes('/api/mentor/notification-counts'), 'MentorPortal fetches notification-counts');
    testAssert(mentorPortalCode.includes('/api/mentor/notifications/mark-seen'), 'MentorPortal marks sections seen');
    testAssert(mentorPortalCode.includes('setInterval') && mentorPortalCode.includes('5000'), 'MentorPortal polls every 5s');
    testAssert(mentorPortalCode.includes('notificationCounts.requests'), 'MentorPortal displays dynamic request notifications');
    testAssert(!mentorPortalCode.includes('${mentees.length}/${maxMentees}'), 'MentorPortal does not display total mentee count on sidebar badge');

    // Faculty Portal checks
    testAssert(facultyPortalCode.includes('/api/faculty/notification-counts'), 'FacultyPortal fetches notification-counts');
    testAssert(facultyPortalCode.includes('/api/faculty/notifications/mark-seen'), 'FacultyPortal marks sections seen');
    testAssert(facultyPortalCode.includes('setInterval') && facultyPortalCode.includes('5000'), 'FacultyPortal polls every 5s');
    testAssert(facultyPortalCode.includes('notificationCounts.students'), 'FacultyPortal displays dynamic student notification badge');
    testAssert(!facultyPortalCode.includes('badge: students.length > 0 ? students.length'), 'FacultyPortal does not display total students count as badge');

    // Admin Portal checks
    testAssert(adminPortalCode.includes('/api/admin/notification-counts'), 'AdminPortal fetches notification-counts');
    testAssert(adminPortalCode.includes('/api/admin/notifications/mark-seen'), 'AdminPortal marks sections seen');
    testAssert(adminPortalCode.includes('setInterval') && adminPortalCode.includes('5000'), 'AdminPortal polls every 5s');

    // 2. Database Schema & Tables
    console.log('\n--- 2. Database Tables & Functions Verification ---');
    const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='user_seen_records'").get();
    testAssert(!!tableCheck, 'user_seen_records table exists');

    const adminTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='admin_seen_records'").get();
    testAssert(!!adminTableCheck, 'admin_seen_records table preserved');

    // 3. User Setup for Testing
    console.log('\n--- 3. Testing Test Users & Tokens ---');
    const hash = hashPassword('TestPassword123!');
    
    // Clean up any old test users
    db.prepare("DELETE FROM users WHERE id IN (9001, 9002, 9003, 9004, 9005, 9006)").run();
    db.prepare("DELETE FROM student_profiles WHERE user_id IN (9001, 9006)").run();
    db.prepare("DELETE FROM mentor_profiles WHERE user_id = 9002").run();
    db.prepare("DELETE FROM faculty_profiles WHERE user_id IN (9003, 9004)").run();
    db.prepare("DELETE FROM faculty_permissions WHERE faculty_user_id IN (9003, 9004)").run();
    db.prepare("DELETE FROM notifications WHERE user_id IN (9001, 9002, 9003, 9004, 9005, 9006)").run();
    db.prepare("DELETE FROM user_seen_records WHERE user_id IN (9001, 9002, 9003, 9004, 9005, 9006) OR record_id IN (9001, 9002, 9003, 9004, 9005, 9006)").run();

    // Test Student
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9001, 'stu_test9001@gprec.ac.in', ?, 'student', 'Test Stu 9001', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO student_profiles (user_id, student_id, department, academic_year, career_interests, skills_to_develop, mentoring_goals)
      VALUES (9001, '20GPREC9001', 'Computer Science & Engineering', '3rd Year', 'AI', 'Node.js', 'Land a top job')
    `).run();
    const studentToken = generateToken({ id: 9001, email: 'stu_test9001@gprec.ac.in', role: 'student', name: 'Test Stu 9001' });

    // Test Mentor
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9002, 'mentor_test9002@gprec.ac.in', ?, 'mentor', 'Test Mentor 9002', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO mentor_profiles (user_id, graduation_year, department, company, job_role, industry, years_of_experience, areas_of_expertise, preferred_mentoring_topics, bio, approval_status, personal_email)
      VALUES (9002, 2018, 'Computer Science & Engineering', 'Google', 'Senior Engineer', 'Software', 6, 'Cloud, Architecture', 'Career Growth', 'Alumni bio', 'approved', 'personal_mentor9002@gmail.com')
    `).run();
    const mentorToken = generateToken({ id: 9002, email: 'mentor_test9002@gprec.ac.in', role: 'mentor', name: 'Test Mentor 9002' });

    // Test Faculty (CSE)
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9003, 'faculty_cse9003@gprec.ac.in', ?, 'faculty', 'Faculty CSE 9003', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO faculty_profiles (user_id, employee_id, department, designation)
      VALUES (9003, 'FAC9003', 'Computer Science & Engineering', 'Assistant Professor')
    `).run();
    db.prepare(`
      INSERT INTO faculty_permissions (faculty_user_id, permission_key) VALUES (9003, 'view_students'), (9003, 'verify_students'), (9003, 'manage_mentors')
    `).run();
    const facultyCseToken = generateToken({ id: 9003, email: 'faculty_cse9003@gprec.ac.in', role: 'faculty', name: 'Faculty CSE 9003', department: 'Computer Science & Engineering' });

    // Test Faculty (ECE)
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9004, 'faculty_ece9004@gprec.ac.in', ?, 'faculty', 'Faculty ECE 9004', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO faculty_profiles (user_id, employee_id, department, designation)
      VALUES (9004, 'FAC9004', 'Electronics & Communication', 'Associate Professor')
    `).run();
    db.prepare(`
      INSERT INTO faculty_permissions (faculty_user_id, permission_key) VALUES (9004, 'view_students'), (9004, 'verify_students'), (9004, 'manage_mentors')
    `).run();
    const facultyEceToken = generateToken({ id: 9004, email: 'faculty_ece9004@gprec.ac.in', role: 'faculty', name: 'Faculty ECE 9004', department: 'Electronics & Communication' });

    // Test Admin
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9005, 'admin_test9005@gprec.ac.in', ?, 'admin', 'Admin 9005', 'active')
    `).run(hash);
    const adminToken = generateToken({ id: 9005, email: 'admin_test9005@gprec.ac.in', role: 'admin', name: 'Admin 9005' });

    // Mark all existing seen for test users to start with clean 0 state
    markStudentRecordsSeen(9001, 'all');
    markMentorRecordsSeen(9002, 'all');
    markFacultyRecordsSeen(9003, 'Computer Science & Engineering', 'all');
    markFacultyRecordsSeen(9004, 'Electronics & Communication', 'all');

    // 4. API Endpoints Initial Counts Test
    console.log('\n--- 4. Initial Notification Counts API Testing ---');
    const stuRes1 = await createMockReqRes('GET', '/api/student/notification-counts', { Authorization: `Bearer ${studentToken}` });
    testAssert(stuRes1.ok && stuRes1.data && typeof stuRes1.data.counts === 'object', 'GET /api/student/notification-counts returns valid counts object');

    const mentorRes1 = await createMockReqRes('GET', '/api/mentor/notification-counts', { Authorization: `Bearer ${mentorToken}` });
    testAssert(mentorRes1.ok && mentorRes1.data && typeof mentorRes1.data.counts === 'object', 'GET /api/mentor/notification-counts returns valid counts object');

    const facultyRes1 = await createMockReqRes('GET', '/api/faculty/notification-counts', { Authorization: `Bearer ${facultyCseToken}` });
    testAssert(facultyRes1.ok && facultyRes1.data && typeof facultyRes1.data.counts === 'object', 'GET /api/faculty/notification-counts returns valid counts object');

    const adminRes1 = await createMockReqRes('GET', '/api/admin/notification-counts', { Authorization: `Bearer ${adminToken}` });
    testAssert(adminRes1.ok && adminRes1.data && typeof adminRes1.data.counts === 'object', 'GET /api/admin/notification-counts returns valid counts object');

    // 5. Trigger Mentor Request Event
    console.log('\n--- 5. Mentor Request Event & Real-Time Count Increment ---');
    // Clear any previous requests for clean test
    db.prepare("DELETE FROM mentor_match_requests WHERE student_id = 9001 AND mentor_id = 9002").run();
    db.prepare("DELETE FROM user_seen_records WHERE user_id = 9002 AND category = 'requests'").run();

    // Insert new mentor match request
    const insertReq = db.prepare(`
      INSERT INTO mentor_match_requests (student_id, mentor_id, message, status, created_at)
      VALUES (9001, 9002, 'Test request', 'Pending', datetime('now'))
    `).run();
    const reqId = insertReq.lastInsertRowid;

    // Check mentor notification count
    const mentorRes2 = await createMockReqRes('GET', '/api/mentor/notification-counts', { Authorization: `Bearer ${mentorToken}` });
    testAssert(mentorRes2.data.counts.requests === 1, `Mentor received notification count 1 for new request (actual: ${mentorRes2.data?.counts?.requests})`);

    // Mentor views requests tab -> marks seen
    const mentorMarkRes = await createMockReqRes('POST', '/api/mentor/notifications/mark-seen', { Authorization: `Bearer ${mentorToken}` }, { category: 'requests' });
    testAssert(mentorMarkRes.ok && mentorMarkRes.data.counts.requests === 0, 'POST /api/mentor/notifications/mark-seen clears requests count to 0');

    // Verify re-fetch returns 0 (database persistence across refresh)
    const mentorRes3 = await createMockReqRes('GET', '/api/mentor/notification-counts', { Authorization: `Bearer ${mentorToken}` });
    testAssert(mentorRes3.data.counts.requests === 0, 'Mentor notification count persists as 0 on subsequent fetch');

    // 6. Mentor Acceptance Event -> Student Notification
    console.log('\n--- 6. Acceptance Notification to Student ---');
    // Update request status to accepted
    db.prepare("UPDATE mentor_match_requests SET status = 'Accepted' WHERE id = ?").run(reqId);
    // Student notification creation
    createNotification(9001, 'Mentor Request Accepted', 'Your mentor request has been accepted!', 'match_accepted', 'requests');

    const stuRes2 = await createMockReqRes('GET', '/api/student/notification-counts', { Authorization: `Bearer ${studentToken}` });
    testAssert(stuRes2.data.counts.requests >= 1, `Student received notification count for request acceptance (actual: ${stuRes2.data?.counts?.requests})`);

    // Student views requests -> marks seen
    const stuMarkRes = await createMockReqRes('POST', '/api/student/notifications/mark-seen', { Authorization: `Bearer ${studentToken}` }, { category: 'requests' });
    testAssert(stuMarkRes.ok && stuMarkRes.data.counts.requests === 0, 'Student marks requests seen, resetting count to 0');

    // 7. Session Request Event -> Real-Time Count on Both Sides
    console.log('\n--- 7. Mentoring Session Request Event ---');
    const insertSession = db.prepare(`
      INSERT INTO mentoring_sessions (mentor_id, student_id, session_date, start_time, end_time, meeting_mode, session_topic, agenda, status, created_at)
      VALUES (9002, 9001, '2026-11-25', '10:00 AM', '11:00 AM', 'Online', 'Career Guidance', 'Roadmap review', 'Requested', datetime('now'))
    `).run();
    const sessionId = insertSession.lastInsertRowid;

    // Both student and mentor should receive session notification
    createNotification(9002, 'New Session Request', 'A student requested a session', 'session_requested', 'sessions');
    createNotification(9001, 'Session Booked', 'You booked a session', 'session_booked', 'sessions');

    const mentorSessRes = await createMockReqRes('GET', '/api/mentor/notification-counts', { Authorization: `Bearer ${mentorToken}` });
    testAssert(mentorSessRes.data.counts.sessions >= 1, `Mentor session notification count >= 1 (actual: ${mentorSessRes.data?.counts?.sessions})`);

    const stuSessRes = await createMockReqRes('GET', '/api/student/notification-counts', { Authorization: `Bearer ${studentToken}` });
    testAssert(stuSessRes.data.counts.sessions >= 1, `Student session notification count >= 1 (actual: ${stuSessRes.data?.counts?.sessions})`);

    // Clear sessions for mentor only
    await createMockReqRes('POST', '/api/mentor/notifications/mark-seen', { Authorization: `Bearer ${mentorToken}` }, { category: 'sessions' });
    const mentorSessAfter = await createMockReqRes('GET', '/api/mentor/notification-counts', { Authorization: `Bearer ${mentorToken}` });
    const stuSessAfter = await createMockReqRes('GET', '/api/student/notification-counts', { Authorization: `Bearer ${studentToken}` });
    testAssert(mentorSessAfter.data.counts.sessions === 0, 'Mentor sessions badge cleared to 0');
    testAssert(stuSessAfter.data.counts.sessions >= 1, 'Student sessions badge remains unaffected (isolation)');

    // 8. Faculty Department Isolation Test
    console.log('\n--- 8. Faculty Notifications & Strict Department Isolation ---');
    // Register a new student in CSE awaiting verification
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9006, 'cse_new_stu@gprec.ac.in', ?, 'student', 'New CSE Student', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO student_profiles (user_id, student_id, department, academic_year, verification_status, career_interests, skills_to_develop, mentoring_goals)
      VALUES (9006, '20GPREC9006', 'Computer Science & Engineering', '1st Year', 'Pending', 'Cloud', 'Python', 'Mentor wanted')
    `).run();

    // Faculty CSE count
    const facCseRes = await createMockReqRes('GET', '/api/faculty/notification-counts', { Authorization: `Bearer ${facultyCseToken}` });
    // Faculty ECE count
    const facEceRes = await createMockReqRes('GET', '/api/faculty/notification-counts', { Authorization: `Bearer ${facultyEceToken}` });

    testAssert(facCseRes.data.counts.students >= 1, `CSE Faculty sees student notification >= 1 (actual: ${facCseRes.data?.counts?.students})`);
    testAssert(facEceRes.data.counts.students === 0, `ECE Faculty sees 0 notifications for CSE student (Strict isolation verified!)`);

    // CSE Faculty views students directory -> marks seen
    const facMarkRes = await createMockReqRes('POST', '/api/faculty/notifications/mark-seen', { Authorization: `Bearer ${facultyCseToken}` }, { category: 'students' });
    testAssert(facMarkRes.ok && facMarkRes.data.counts.students === 0, 'CSE Faculty marks students seen -> resets to 0');

    // 9. Dashboard Integration Check (dashboard returns notificationCounts)
    console.log('\n--- 9. Dashboard API Response Verification ---');
    const stuDash = await createMockReqRes('GET', '/api/student/dashboard', { Authorization: `Bearer ${studentToken}` });
    testAssert(stuDash.ok && typeof stuDash.data.notificationCounts === 'object', 'Student dashboard includes notificationCounts');

    const mentorDash = await createMockReqRes('GET', '/api/mentor/dashboard', { Authorization: `Bearer ${mentorToken}` });
    testAssert(mentorDash.ok && typeof mentorDash.data.notificationCounts === 'object', 'Mentor dashboard includes notificationCounts');

    const facDash = await createMockReqRes('GET', '/api/faculty/dashboard', { Authorization: `Bearer ${facultyCseToken}` });
    testAssert(facDash.ok && typeof facDash.data.notificationCounts === 'object', 'Faculty dashboard includes notificationCounts');

    // Clean up test data
    console.log('\n--- Clean up test records ---');
    db.prepare("DELETE FROM mentor_match_requests WHERE id = ?").run(reqId);
    db.prepare("DELETE FROM mentoring_sessions WHERE id = ?").run(sessionId);
    db.prepare("DELETE FROM notifications WHERE user_id IN (9001, 9002, 9003, 9004, 9005, 9006)").run();
    db.prepare("DELETE FROM user_seen_records WHERE user_id IN (9001, 9002, 9003, 9004, 9005, 9006)").run();
    db.prepare("DELETE FROM student_profiles WHERE user_id IN (9001, 9006)").run();
    db.prepare("DELETE FROM mentor_profiles WHERE user_id = 9002").run();
    db.prepare("DELETE FROM faculty_profiles WHERE user_id IN (9003, 9004)").run();
    db.prepare("DELETE FROM faculty_permissions WHERE faculty_user_id IN (9003, 9004)").run();
    db.prepare("DELETE FROM users WHERE id IN (9001, 9002, 9003, 9004, 9005, 9006)").run();

  } catch (err) {
    console.error('Test execution error:', err);
    testAssert(false, `Unexpected error: ${err.message}`);
  }

  console.log('\n=================================================================');
  console.log(`TEST SUMMARY: ${passed}/${total} tests passed (${Math.round(passed/total*100)}%)`);
  console.log('=================================================================');

  if (passed === total) {
    console.log('ALL IMMEDIATE NOTIFICATION TESTS PASSED SUCCESSFULLY!');
    process.exit(0);
  } else {
    console.error('SOME TESTS FAILED.');
    process.exit(1);
  }
}

runTests();
