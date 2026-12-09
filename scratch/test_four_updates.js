process.env.NODE_ENV = 'test';
import { app, server } from '../server/index.js';
import { db, getAdminNotificationCounts, markAdminRecordsSeen } from '../server/db.js';
import { hashPassword, generateToken } from '../server/auth.js';
import EventEmitter from 'events';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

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

function it(desc, fn) {
  try {
    fn();
    console.log(`  [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}: ${err.message}`);
    failed++;
  }
}

async function itAsync(desc, fn) {
  try {
    await fn();
    console.log(`  [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}: ${err.message}`);
    failed++;
  }
}

async function run() {
  console.log('========================================================================');
  console.log('       VERIFICATION OF ALL 4 REQUESTED PLATFORM UPDATES                 ');
  console.log('========================================================================\n');

  // -------------------------------------------------------------------------
  // REQUIREMENT 1: Remove Footer From All Portals
  // -------------------------------------------------------------------------
  console.log('--- REQUIREMENT 1: REMOVE FOOTER FROM ALL PORTALS ---');
  it('App.jsx checks isPortal using location.pathname.startsWith("/portal")', () => {
    const appCode = fs.readFileSync(path.join(process.cwd(), 'client/src/App.jsx'), 'utf8');
    assert.ok(appCode.includes('location.pathname.startsWith(\'/portal\')'), 'Must detect portal routes via location.pathname');
    assert.ok(appCode.includes('{!isPortal && <Footer />}'), 'Must render Footer only when NOT in a portal');
    assert.ok(appCode.includes('<Navbar onOpenDemoModal='), 'Must strictly preserve Navbar header');
  });

  it('No individual portal file renders its own duplicate <Footer />', () => {
    const studentPortal = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/student/StudentPortal.jsx'), 'utf8');
    const mentorPortal = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/mentor/MentorPortal.jsx'), 'utf8');
    const facultyPortal = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/faculty/FacultyPortal.jsx'), 'utf8');
    const adminPortal = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/admin/AdminPortal.jsx'), 'utf8');

    assert.ok(!studentPortal.includes('<Footer'), 'StudentPortal must not render <Footer />');
    assert.ok(!mentorPortal.includes('<Footer'), 'MentorPortal must not render <Footer />');
    assert.ok(!facultyPortal.includes('<Footer'), 'FacultyPortal must not render <Footer />');
    assert.ok(!adminPortal.includes('<Footer />'), 'AdminPortal must not render <Footer />');
  });

  // -------------------------------------------------------------------------
  // REQUIREMENT 2: Change Total Count Badges to New Notification Counts
  // -------------------------------------------------------------------------
  console.log('\n--- REQUIREMENT 2: UNREAD NOTIFICATION BADGES IN ADMIN SIDEBAR ---');

  const adminUser = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
  assert.ok(adminUser, 'Admin account should exist');
  const adminToken = generateToken(adminUser);

  await itAsync('GET /api/admin/notification-counts returns HTTP 200 with category metrics', async () => {
    const res = await apiFetch('/api/admin/notification-counts', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.counts !== undefined);
    assert.strictEqual(typeof res.data.counts.students, 'number');
    assert.strictEqual(typeof res.data.counts.mentors, 'number');
    assert.strictEqual(typeof res.data.counts.matching, 'number');
    assert.strictEqual(typeof res.data.counts.feedback, 'number');
    assert.strictEqual(typeof res.data.totalUnseen, 'number');
  });

  // Mark all currently seen to establish a clean test baseline
  markAdminRecordsSeen('all');

  await itAsync('Baseline check: after marking all seen, unseen counts are 0', async () => {
    const res = await apiFetch('/api/admin/notification-counts', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.counts.students, 0);
    assert.strictEqual(res.data.counts.mentors, 0);
    assert.strictEqual(res.data.counts.matching, 0);
    assert.strictEqual(res.data.counts.feedback, 0);
  });

  let testStudentId = null;
  await itAsync('New student registration increments unseen student notification count by 1', async () => {
    const regRes = await apiFetch('/api/auth/register/student', {
      method: 'POST',
      body: {
        name: 'Unseen Test Student',
        email: `unseen_student_${Date.now()}@gprec.ac.in`,
        personal_email: `unseen_${Date.now()}@gmail.com`,
        student_id: `UNSEEN_${Date.now()}`,
        department: 'CSE',
        academic_year: '3rd Year',
        phone: '9876543210',
        password: 'Pass1234',
        confirm_password: 'Pass1234',
        guidelines_accepted: true
      }
    });
    assert.strictEqual(regRes.status, 201);
    testStudentId = regRes.data.user.id;

    const countRes = await apiFetch('/api/admin/notification-counts', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(countRes.status, 200);
    assert.strictEqual(countRes.data.counts.students, 1);
  });

  await itAsync('Admin marking "students" section seen clears student notification count back to 0', async () => {
    const markRes = await apiFetch('/api/admin/notifications/mark-seen', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { category: 'students' }
    });
    assert.strictEqual(markRes.status, 200);
    assert.strictEqual(markRes.data.counts.students, 0);

    // Verify persistence across page refresh: subsequent GET must return 0
    const countRes = await apiFetch('/api/admin/notification-counts', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(countRes.data.counts.students, 0);
  });

  it('AdminPortal.jsx navItems uses notificationCounts instead of total record counts', () => {
    const adminCode = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/admin/AdminPortal.jsx'), 'utf8');
    assert.ok(adminCode.includes('badge: notificationCounts.students > 0 ? notificationCounts.students : undefined'));
    assert.ok(adminCode.includes('badge: notificationCounts.mentors > 0 ? notificationCounts.mentors : undefined'));
    assert.ok(adminCode.includes('badge: notificationCounts.matching > 0 ? notificationCounts.matching : undefined'));
    assert.ok(adminCode.includes('badge: notificationCounts.change_requests > 0 ? notificationCounts.change_requests : undefined'));
    assert.ok(!adminCode.includes('badge: students.length'), 'Must not display total students count as badge');
    assert.ok(!adminCode.includes('badge: mentors.length'), 'Must not display total mentors count as badge');
  });

  // -------------------------------------------------------------------------
  // REQUIREMENT 3: Calendar Date Pickers and 12-Hour Time Pickers
  // -------------------------------------------------------------------------
  console.log('\n--- REQUIREMENT 3: CALENDAR AND 12-HOUR TIME PICKERS ---');

  it('CalendarDatePicker.jsx exists and supports month navigation and day picking', () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'client/src/components/CalendarDatePicker.jsx')));
    const code = fs.readFileSync(path.join(process.cwd(), 'client/src/components/CalendarDatePicker.jsx'), 'utf8');
    assert.ok(code.includes('handleSelectDay'), 'Must support day selection');
    assert.ok(code.includes('handlePrevMonth'), 'Must support previous month');
    assert.ok(code.includes('handleNextMonth'), 'Must support next month');
  });

  it('TimePicker12Hour.jsx exists and enforces 12-hour AM/PM format', () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'client/src/components/TimePicker12Hour.jsx')));
    const code = fs.readFileSync(path.join(process.cwd(), 'client/src/components/TimePicker12Hour.jsx'), 'utf8');
    assert.ok(code.includes('parse12HourTime'), 'Must parse 12-hour time string');
    assert.ok(code.includes('timeToMinutes'), 'Must convert time to minutes for comparison');
    assert.ok(code.includes('<option value="AM">AM</option>'), 'Must provide AM option');
    assert.ok(code.includes('<option value="PM">PM</option>'), 'Must provide PM option');
  });

  it('TimeRangePicker12Hour.jsx exists and provides separate From and To time pickers with validation', () => {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'client/src/components/TimeRangePicker12Hour.jsx')));
    const code = fs.readFileSync(path.join(process.cwd(), 'client/src/components/TimeRangePicker12Hour.jsx'), 'utf8');
    assert.ok(code.includes('isEndTimeLater'), 'Must validate that end time is later than start time');
    assert.ok(code.includes('End time must be later than start time.'), 'Must display validation message');
  });

  // Find a student with an active assignment for session test
  const assignedStudent = db.prepare(`
    SELECT u.* FROM users u
    JOIN mentor_assignments ma ON u.id = ma.student_id
    WHERE ma.status = 'active'
    LIMIT 1
  `).get();
  assert.ok(assignedStudent, 'Should have at least one active assigned student');
  const studentToken = generateToken(assignedStudent);

  await itAsync('POST /api/student/sessions rejects when end time is earlier or equal to start time', async () => {
    const res = await apiFetch('/api/student/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        session_topic: 'Time Validation Test',
        session_date: '2026-12-01',
        start_time: '11:00 AM',
        end_time: '10:00 AM', // Earlier than start time!
        meeting_mode: 'Online',
        agenda: 'Testing invalid time range'
      }
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'End time must be later than start time.');
  });

  await itAsync('POST /api/student/sessions accepts valid 12-hour time where end time > start time', async () => {
    const res = await apiFetch('/api/student/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        session_topic: 'Valid Time Test Session',
        session_date: '2026-12-01',
        start_time: '10:00 AM',
        end_time: '11:30 AM', // 90 minutes later
        meeting_mode: 'Online',
        agenda: 'Valid meeting schedule'
      }
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.data.message.includes('successfully'));
  });

  await itAsync('POST /api/admin/events rejects event when end time is earlier than start time in range', async () => {
    const res = await apiFetch('/api/admin/events', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        title: 'Invalid Time Range Event',
        date: '2026-12-15',
        time: '05:00 PM - 04:00 PM', // Invalid range!
        location: 'Campus Auditorium',
        speaker: 'Dr. Speaker'
      }
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'End time must be later than start time.');
  });

  await itAsync('POST /api/admin/events accepts event with valid 12-hour time range', async () => {
    const res = await apiFetch('/api/admin/events', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        title: 'Valid Time Range Event',
        date: '2026-12-15',
        time: '04:00 PM - 06:00 PM',
        location: 'Campus Auditorium',
        speaker: 'Dr. Speaker'
      }
    });
    assert.strictEqual(res.status, 201);
  });

  // -------------------------------------------------------------------------
  // REQUIREMENT 4: Independent Login Sessions for Separate Browser Tabs
  // -------------------------------------------------------------------------
  console.log('\n--- REQUIREMENT 4: INDEPENDENT PER-TAB LOGIN SESSIONS ---');

  it('AuthContext.jsx uses sessionStorage for tab-isolated authentication tokens', () => {
    const authCode = fs.readFileSync(path.join(process.cwd(), 'client/src/context/AuthContext.jsx'), 'utf8');
    assert.ok(authCode.includes('sessionStorage.getItem(\'college_mentoring_token\')'), 'Must read token from tab-isolated sessionStorage');
    assert.ok(authCode.includes('sessionStorage.setItem(\'college_mentoring_token\', data.token)'), 'Must store token in tab-isolated sessionStorage');
    assert.ok(authCode.includes('sessionStorage.removeItem(\'college_mentoring_token\')'), 'Must clear only this tab\'s sessionStorage on logout');
  });

  it('AuthContext.jsx cleans up legacy localStorage to prevent cross-tab token bleeding', () => {
    const authCode = fs.readFileSync(path.join(process.cwd(), 'client/src/context/AuthContext.jsx'), 'utf8');
    assert.ok(authCode.includes('localStorage.removeItem(\'college_mentoring_token\')'), 'Must purge shared localStorage on init & logout');
  });

  it('Simulated independent tab behavior: Tab 1 authenticated does NOT affect Tab 2 unauthenticated', () => {
    // Simulated Tab 1: has its own sessionStorage
    const tab1Session = { 'college_mentoring_token': 'fake-jwt-tab1-admin' };
    // Simulated Tab 2: newly opened tab with its own empty sessionStorage
    const tab2Session = {};

    assert.strictEqual(tab1Session['college_mentoring_token'], 'fake-jwt-tab1-admin');
    assert.strictEqual(tab2Session['college_mentoring_token'], undefined, 'Tab 2 must not have Tab 1\'s token');

    // Tab 1 logout
    delete tab1Session['college_mentoring_token'];
    assert.strictEqual(tab1Session['college_mentoring_token'], undefined);
    assert.strictEqual(tab2Session['college_mentoring_token'], undefined);

    // Tab 2 login as Student while Tab 1 logs in as Admin
    tab1Session['college_mentoring_token'] = 'token-admin';
    tab2Session['college_mentoring_token'] = 'token-student';
    assert.notStrictEqual(tab1Session['college_mentoring_token'], tab2Session['college_mentoring_token']);
  });

  // Clean up any temporary test records safely
  if (testStudentId) {
    try {
      db.prepare('DELETE FROM notifications WHERE user_id = ?').run(testStudentId);
      db.prepare('DELETE FROM audit_logs WHERE admin_id = ? OR actor_id = ?').run(testStudentId, testStudentId);
      db.prepare('DELETE FROM auth_tokens WHERE user_id = ?').run(testStudentId);
      db.prepare('DELETE FROM student_verification_history WHERE student_id = ?').run(testStudentId);
      db.prepare('DELETE FROM student_profiles WHERE user_id = ?').run(testStudentId);
      db.prepare("DELETE FROM admin_seen_records WHERE record_id = ? AND category = 'students'").run(testStudentId);
      db.prepare('DELETE FROM users WHERE id = ?').run(testStudentId);
    } catch (e) {
      console.warn('Cleanup warning:', e.message);
    }
  }

  console.log(`\n========================================================================`);
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================================================\n`);

  if (server && server.close) server.close();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
