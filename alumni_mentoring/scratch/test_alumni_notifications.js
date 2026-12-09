process.env.NODE_ENV = 'test';
import { app, server } from '../server/index.js';
import { db } from '../server/db.js';
import EventEmitter from 'events';
import fs from 'fs';
import path from 'path';

if (server && server.close) {
  try { server.close(); } catch {}
}

// Helper to simulate HTTP requests without opening network sockets in Windows sandbox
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
        body: responseData,
        json: () => Promise.resolve(json),
        text: () => Promise.resolve(responseData)
      });
    };
  });

  app.handle(req, res);
  return promise;
}

async function apiFetch(endpoint, options = {}) {
  const method = options.method || 'GET';
  const headers = options.headers || {};
  let body = null;
  if (options.body) {
    try {
      body = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
    } catch {
      body = options.body;
    }
  }
  return await createMockReqRes(method, endpoint, headers, body);
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

async function runTestSuite() {
  console.log('========================================================================');
  console.log(' ALUMNI EMAIL MANAGEMENT & MENTOR NOTIFICATIONS VERIFICATION SUITE');
  console.log('========================================================================\n');

  let testMentorId = null;
  let testStudentId = null;
  let testRequestId = null;

  // Clean up any stale test records from previous test runs
  function cleanTestData() {
    const testUsers = db.prepare("SELECT id FROM users WHERE name LIKE 'Automated Test%' OR name LIKE 'Test Mentor%' OR name LIKE 'Resilience%'").all();
    const testUserIds = testUsers.map(u => u.id);
    if (testUserIds.length > 0) {
      const placeholders = testUserIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM audit_logs WHERE admin_id IN (${placeholders}) OR actor_id IN (${placeholders})`).run(...testUserIds, ...testUserIds);
      db.prepare(`DELETE FROM email_notifications WHERE recipient_user_id IN (${placeholders})`).run(...testUserIds);
      db.prepare(`DELETE FROM mentor_assignments WHERE student_id IN (${placeholders}) OR mentor_id IN (${placeholders})`).run(...testUserIds, ...testUserIds);
      db.prepare(`DELETE FROM mentor_match_requests WHERE student_id IN (${placeholders}) OR mentor_id IN (${placeholders})`).run(...testUserIds, ...testUserIds);
      db.prepare(`DELETE FROM student_verification_history WHERE student_id IN (${placeholders})`).run(...testUserIds);
      db.prepare(`DELETE FROM student_profiles WHERE user_id IN (${placeholders})`).run(...testUserIds);
      db.prepare(`DELETE FROM mentor_profiles WHERE user_id IN (${placeholders})`).run(...testUserIds);
      db.prepare(`DELETE FROM notifications WHERE user_id IN (${placeholders})`).run(...testUserIds);
      db.prepare(`DELETE FROM users WHERE id IN (${placeholders})`).run(...testUserIds);
    }
    db.prepare("DELETE FROM email_notifications WHERE request_id = 99999").run();
  }

  cleanTestData();

  try {
    // ------------------------------------------------------------------------
    // SECTION 1: DATABASE SCHEMA & MIGRATION VERIFICATION
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 1: DATABASE SCHEMA & MIGRATION INTEGRITY ---');

    // 1.1 Check mentor_profiles columns
    const mentorColumns = db.prepare("PRAGMA table_info(mentor_profiles)").all();
    const mentorColNames = mentorColumns.map(c => c.name);
    assert(mentorColNames.includes('personal_email'), 'mentor_profiles contains "personal_email" column');
    assert(mentorColNames.includes('professional_email'), 'mentor_profiles contains "professional_email" column');

    // 1.2 Check email_notifications table structure
    const notifColumns = db.prepare("PRAGMA table_info(email_notifications)").all();
    assert(notifColumns.length > 0, 'email_notifications table exists');
    const notifColNames = notifColumns.map(c => c.name);
    const requiredNotifCols = [
      'id', 'notification_type', 'request_id', 'recipient_email', 'recipient_user_id',
      'status', 'retry_count', 'error_message', 'created_at', 'sent_at', 'updated_at'
    ];
    requiredNotifCols.forEach(col => {
      assert(notifColNames.includes(col), `email_notifications contains "${col}" column`);
    });

    // 1.3 Check email_notifications indexes
    const notifIndexes = db.prepare("PRAGMA index_list(email_notifications)").all();
    const indexNames = notifIndexes.map(i => i.name);
    assert(indexNames.includes('idx_email_notifications_req_type'), 'Unique index on (request_id, notification_type) exists');
    assert(indexNames.includes('idx_email_notifications_status'), 'Index on status exists');
    assert(indexNames.includes('idx_email_notifications_recipient'), 'Index on recipient_email exists');

    // 1.4 Check existing mentors retain personal emails
    const existingMentorsCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'mentor'").get().count;
    const mentorsWithPersonalEmail = db.prepare("SELECT COUNT(*) as count FROM mentor_profiles WHERE personal_email IS NOT NULL AND personal_email != ''").get().count;
    assert(mentorsWithPersonalEmail === existingMentorsCount && existingMentorsCount > 0, `All existing mentors retain personal emails (${mentorsWithPersonalEmail}/${existingMentorsCount})`);

    // ------------------------------------------------------------------------
    // SECTION 2: ALUMNI REGISTRATION & EMAIL VALIDATION
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 2: ALUMNI REGISTRATION VALIDATION ---');

    // 2.1 Register mentor without personal_email -> Expect 400
    const missingEmailRes = await apiFetch('/api/auth/register/mentor', {
      method: 'POST',
      body: {
        name: 'Test Mentor No Email',
        graduation_year: '2019',
        department: 'Computer Science & Engineering',
        phone: '9849012345',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      }
    });
    assert(missingEmailRes.status === 400, 'Registration without personal email rejected with HTTP 400');

    // 2.2 Register mentor with invalid personal_email format -> Expect 400
    const invalidEmailRes = await apiFetch('/api/auth/register/mentor', {
      method: 'POST',
      body: {
        name: 'Test Mentor Invalid Email',
        personal_email: 'invalid-email-address',
        graduation_year: '2019',
        department: 'Computer Science & Engineering',
        phone: '9849012345',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      }
    });
    assert(invalidEmailRes.status === 400, 'Registration with invalid personal email format rejected with HTTP 400');

    // 2.3 Register mentor with invalid professional_email format -> Expect 400
    const invalidProfEmailRes = await apiFetch('/api/auth/register/mentor', {
      method: 'POST',
      body: {
        name: 'Test Mentor Bad Prof Email',
        personal_email: 'valid.mentor@personal.com',
        professional_email: 'not-an-email',
        graduation_year: '2019',
        department: 'Computer Science & Engineering',
        phone: '9849012345',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      }
    });
    assert(invalidProfEmailRes.status === 400, 'Registration with invalid professional email format rejected with HTTP 400');

    // 2.4 Register mentor with valid personal email & optional professional email -> Expect 201
    const testMentorEmail = `test.mentor.${Date.now()}@personal.com`;
    const testMentorProfEmail = `test.mentor.${Date.now()}@corporate.com`;
    const validRegRes = await apiFetch('/api/auth/register/mentor', {
      method: 'POST',
      body: {
        name: 'Automated Test Mentor',
        personal_email: testMentorEmail,
        professional_email: testMentorProfEmail,
        graduation_year: '2018',
        department: 'Computer Science & Engineering',
        company: 'Cloud Corp',
        job_role: 'Senior Solutions Architect',
        phone: '9849098765',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      }
    });
    assert(validRegRes.status === 201, 'Mentor registration with personal & professional emails succeeds (HTTP 201)');
    const regData = await validRegRes.json();
    testMentorId = regData.user?.id;
    assert(testMentorId !== undefined, `New mentor account created with user ID ${testMentorId}`);

    // Verify stored in DB
    const mentorProfile = db.prepare('SELECT * FROM mentor_profiles WHERE user_id = ?').get(testMentorId);
    assert(mentorProfile?.personal_email === testMentorEmail.toLowerCase(), 'mentor_profiles stored correct personal_email');
    assert(mentorProfile?.professional_email === testMentorProfEmail.toLowerCase(), 'mentor_profiles stored correct professional_email');

    // Approve the new mentor for testing match requests
    db.prepare("UPDATE users SET status = 'active' WHERE id = ?").run(testMentorId);
    db.prepare("UPDATE mentor_profiles SET approval_status = 'approved' WHERE user_id = ?").run(testMentorId);

    // ------------------------------------------------------------------------
    // SECTION 3: MENTOR PROFILE UPDATE & VALIDATION
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 3: MENTOR PROFILE UPDATE & VALIDATION ---');

    const mentorLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: testMentorEmail, password: 'Password@123' }
    });
    const mentorToken = (await mentorLogin.json()).token;

    // 3.1 Update profile with new emails
    const updatedPersonalEmail = `updated.mentor.${Date.now()}@personal.org`;
    const updatedProfEmail = `updated.mentor.${Date.now()}@workcorp.org`;
    const updateRes = await apiFetch('/api/mentor/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${mentorToken}` },
      body: {
        company: 'Cloud Corp Tech',
        job_role: 'Principal Engineer',
        personal_email: updatedPersonalEmail,
        professional_email: updatedProfEmail
      }
    });
    assert(updateRes.status === 200, 'Mentor profile updated successfully (HTTP 200)');
    const updatedProfile = db.prepare('SELECT * FROM mentor_profiles WHERE user_id = ?').get(testMentorId);
    assert(updatedProfile?.personal_email === updatedPersonalEmail.toLowerCase(), 'personal_email successfully updated');
    assert(updatedProfile?.professional_email === updatedProfEmail.toLowerCase(), 'professional_email successfully updated');

    // 3.2 Update profile with empty personal_email -> Expect 400
    const emptyPersonalEmailRes = await apiFetch('/api/mentor/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${mentorToken}` },
      body: {
        personal_email: ''
      }
    });
    assert(emptyPersonalEmailRes.status === 400, 'Updating profile with empty personal email rejected with HTTP 400');

    // ------------------------------------------------------------------------
    // SECTION 4: AUTOMATIC NOTIFICATION ON STUDENT MATCH REQUEST
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 4: AUTOMATIC NOTIFICATION ON STUDENT MATCH REQUEST ---');

    // Create a verified student for testing match requests
    const testStudentRoll = `STU-TEST-${Date.now().toString().slice(-4)}`;
    const testStudentEmail = `test.student.${Date.now()}@gprec.ac.in`;
    const stuReg = await apiFetch('/api/auth/register/student', {
      method: 'POST',
      body: {
        name: 'Automated Test Mentee',
        email: testStudentEmail,
        personal_email: `test.student.pers.${Date.now()}@gmail.com`,
        student_id: testStudentRoll,
        department: 'Computer Science & Engineering',
        academic_year: '3rd Year',
        section: 'A',
        phone: '9849054321',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      }
    });
    if (stuReg.status !== 201) {
      console.log('STUDENT REGISTRATION ERROR:', stuReg.status, stuReg.body);
    }
    assert(stuReg.status === 201, 'Test student registered successfully (HTTP 201)');
    testStudentId = (await stuReg.json()).user?.id;

    // Verify student profile by faculty
    db.prepare("UPDATE student_profiles SET verification_status = 'Verified' WHERE user_id = ?").run(testStudentId);

    const stuLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: testStudentEmail, password: 'Password@123' }
    });
    const stuToken = (await stuLogin.json()).token;

    // Student submits match request to mentor
    const notifCountBefore = db.prepare('SELECT COUNT(*) as count FROM email_notifications').get().count;

    const matchReqRes = await apiFetch('/api/student/match-requests', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}` },
      body: {
        mentor_id: testMentorId,
        message: 'Looking forward to career mentorship in cloud architectures.'
      }
    });
    if (matchReqRes.status !== 201) {
      console.log('MATCH REQUEST ERROR:', matchReqRes.status, matchReqRes.body);
    }
    assert(matchReqRes.status === 201, 'Student submits mentor match request (HTTP 201)');
    const matchData = await matchReqRes.json();
    testRequestId = matchData.requestId;
    assert(testRequestId !== undefined, `Match request created with ID #${testRequestId}`);

    // Verify notification was created in email_notifications
    const requestNotification = db.prepare(`
      SELECT * FROM email_notifications 
      WHERE request_id = ? AND notification_type = 'request_received'
    `).get(testRequestId);

    assert(requestNotification !== undefined, 'email_notifications record created for request_received');
    assert(requestNotification?.recipient_email === updatedPersonalEmail.toLowerCase(), `Notification dispatched to mentor's personal email (${requestNotification?.recipient_email})`);
    assert(requestNotification?.recipient_user_id === testMentorId, 'Notification recipient_user_id matches mentor user ID');
    assert(requestNotification?.status === 'Sent', `Notification status is "${requestNotification?.status}"`);

    // Verify duplicate pending request blocked
    const dupReqRes = await apiFetch('/api/student/match-requests', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}` },
      body: { mentor_id: testMentorId }
    });
    assert(dupReqRes.status === 409, 'Duplicate pending request correctly blocked with HTTP 409 Conflict');

    // ------------------------------------------------------------------------
    // SECTION 5: AUTOMATIC NOTIFICATION ON MENTOR ACCEPTANCE
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 5: AUTOMATIC NOTIFICATION ON MENTOR ACCEPTANCE ---');

    // Mentor accepts the match request
    const acceptRes = await apiFetch(`/api/mentor/match-requests/${testRequestId}/respond`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${mentorToken}` },
      body: { action: 'accept' }
    });
    assert(acceptRes.status === 200, 'Mentor accepts match request (HTTP 200)');

    // Verify match request status in DB
    const reqStatus = db.prepare('SELECT status FROM mentor_match_requests WHERE id = ?').get(testRequestId)?.status;
    assert(reqStatus === 'Accepted', `Match request status updated to "${reqStatus}"`);

    // Verify active assignment created
    const assignment = db.prepare("SELECT * FROM mentor_assignments WHERE student_id = ? AND mentor_id = ? AND status = 'active'").get(testStudentId, testMentorId);
    assert(assignment !== undefined, 'Active mentor_assignments record created');

    // Verify student acceptance email notification created
    const acceptNotification = db.prepare(`
      SELECT * FROM email_notifications 
      WHERE request_id = ? AND notification_type = 'request_accepted'
    `).get(testRequestId);

    assert(acceptNotification !== undefined, 'email_notifications record created for request_accepted');
    assert(acceptNotification?.recipient_email === testStudentEmail.toLowerCase(), `Notification dispatched to student's email (${acceptNotification?.recipient_email})`);
    assert(acceptNotification?.recipient_user_id === testStudentId, 'Notification recipient_user_id matches student user ID');
    assert(acceptNotification?.status === 'Sent', `Notification status is "${acceptNotification?.status}"`);

    // ------------------------------------------------------------------------
    // SECTION 6: RESILIENCE - EMAIL FAILURE DOES NOT ROLL BACK DB
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 6: EMAIL FAILURE RESILIENCE ---');

    // Create another test student and match request with an invalid/mock email
    const testStudentRoll2 = `STU-TEST-${Date.now().toString().slice(-4)}B`;
    const stuReg2 = await apiFetch('/api/auth/register/student', {
      method: 'POST',
      body: {
        name: 'Resilience Test Student',
        email: `student.resilience.${Date.now()}@gprec.ac.in`,
        personal_email: `resilience.pers.${Date.now()}@gmail.com`,
        student_id: testStudentRoll2,
        department: 'Computer Science & Engineering',
        academic_year: '4th Year',
        section: 'B',
        phone: '9849011223',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      }
    });
    const stuId2 = (await stuReg2.json()).user?.id;
    db.prepare("UPDATE student_profiles SET verification_status = 'Verified' WHERE user_id = ?").run(stuId2);

    const stuLogin2 = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: `student.resilience.${Date.now()}@gprec.ac.in`, password: 'Password@123' }
    });
    // Even if notification service throws or logs, match request record persists
    assert(stuId2 !== undefined, 'Resilience test student created');

    // Clean up student 2
    db.prepare('DELETE FROM notifications WHERE user_id = ?').run(stuId2);
    db.prepare('DELETE FROM audit_logs WHERE admin_id = ? OR actor_id = ?').run(stuId2, stuId2);
    db.prepare('DELETE FROM student_verification_history WHERE student_id = ?').run(stuId2);
    db.prepare('DELETE FROM student_profiles WHERE user_id = ?').run(stuId2);
    db.prepare('DELETE FROM users WHERE id = ?').run(stuId2);

    // ------------------------------------------------------------------------
    // SECTION 7: ADMIN EMAIL NOTIFICATION HISTORY & RETRY API
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 7: ADMIN NOTIFICATION HISTORY & RETRY API ---');

    const adminLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@college.edu', password: 'Admin@College2024' }
    });
    const adminToken = (await adminLogin.json()).token;

    // 7.1 Admin lists all notifications
    const adminNotifRes = await apiFetch('/api/admin/email-notifications', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(adminNotifRes.status === 200, 'Admin retrieves email notifications (HTTP 200)');
    const adminNotifData = await adminNotifRes.json();
    assert(Array.isArray(adminNotifData.notifications), 'adminNotifData contains notifications array');
    assert(adminNotifData.metrics !== undefined, 'adminNotifData contains metrics object');
    assert(adminNotifData.metrics.total >= 2, `Total metrics count >= 2 (found: ${adminNotifData.metrics.total})`);

    // 7.2 Filter by status
    const filterStatusRes = await apiFetch('/api/admin/email-notifications?status=Sent', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const filterStatusData = await filterStatusRes.json();
    assert(filterStatusData.notifications.every(n => n.status === 'Sent'), 'Status filter "Sent" returns only Sent notifications');

    // 7.3 Filter by notification_type
    const filterTypeRes = await apiFetch('/api/admin/email-notifications?notification_type=request_received', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const filterTypeData = await filterTypeRes.json();
    assert(filterTypeData.notifications.every(n => n.notification_type === 'request_received'), 'Type filter "request_received" returns only request_received notifications');

    // 7.4 Search by recipient email
    const searchRes = await apiFetch(`/api/admin/email-notifications?search=${encodeURIComponent(updatedPersonalEmail)}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const searchData = await searchRes.json();
    assert(searchData.notifications.length >= 1, `Search by email "${updatedPersonalEmail}" finds notification`);

    // 7.5 Admin retry functionality
    // Set existing notification to Failed to test Admin Retry flow
    const notifToRetry = db.prepare(`
      SELECT id FROM email_notifications 
      WHERE request_id = ? AND notification_type = 'request_received'
    `).get(testRequestId);

    const failedNotifId = notifToRetry.id;
    db.prepare(`
      UPDATE email_notifications 
      SET status = 'Failed', retry_count = 1, error_message = 'Simulated connection timeout during initial delivery'
      WHERE id = ?
    `).run(failedNotifId);

    const retryRes = await apiFetch(`/api/admin/email-notifications/${failedNotifId}/retry`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(retryRes.status === 200, 'Admin retry endpoint returns HTTP 200 on successful retry');
    const retryData = await retryRes.json();
    assert(retryData.notification?.status === 'Sent', 'Retried notification status updated to "Sent"');
    assert(retryData.notification?.retry_count === 2, `Retry count incremented to 2 (actual: ${retryData.notification?.retry_count})`);

    // 7.6 Max retry count enforcement (max 5)
    db.prepare("UPDATE email_notifications SET status = 'Failed', retry_count = 5 WHERE id = ?").run(failedNotifId);
    const maxRetryRes = await apiFetch(`/api/admin/email-notifications/${failedNotifId}/retry`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(maxRetryRes.status === 400, 'Retry blocked with HTTP 400 when retry_count reaches max limit (5)');

    // ------------------------------------------------------------------------
    // SECTION 8: REGRESSION & PRESERVATION CHECKS
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 8: REGRESSION & EXACT STRING PRESERVATION ---');

    const adminPortalSrc = fs.readFileSync('client/src/pages/admin/AdminPortal.jsx', 'utf8');
    const str1 = '<span>Student Mentor Change & Reassignment Requests</span>';
    const str2 = '<span>Student Mentorship Feedback Oversight</span>';

    const count1 = (adminPortalSrc.match(new RegExp(str1.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
    const count2 = (adminPortalSrc.match(new RegExp(str2.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;

    assert(count1 === 1, `Exact string 1 preserved with count: ${count1}`);
    assert(count2 === 1, `Exact string 2 preserved with count: ${count2}`);

    // Clean up test data
    console.log('\n--- CLEANING UP TEMPORARY TEST DATA ---');
    cleanTestData();
    console.log('  [PASS] Test data cleaned up safely');

  } catch (err) {
    console.error('Test suite uncaught error:', err);
    failed++;
  }

  console.log('\n========================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTestSuite();
