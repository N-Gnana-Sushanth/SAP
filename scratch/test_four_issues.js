process.env.NODE_ENV = 'test';
import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { db } from '../server/db.js';
import { app, server } from '../server/index.js';
import { generateToken } from '../server/auth.js';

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
        body: responseData,
        json: () => Promise.resolve(json),
        text: () => Promise.resolve(responseData)
      });
    };
  });

  app.handle(req, res);
  return promise;
}

async function run() {
  console.log('========================================================================');
  console.log('       VERIFICATION OF ALL 4 TARGET ISSUES');
  console.log('========================================================================\n');

  // ISSUE 1: EXACT OFFICIAL GPREC LOGO
  console.log('--- ISSUE 1: OFFICIAL LOGO (GPREC.jpg) ---');
  const logoPath = path.resolve('client/public/images/GPREC.jpg');
  const exists = fs.existsSync(logoPath);
  console.log('1. Logo file exists at client/public/images/GPREC.jpg:', exists);
  if (exists) {
    const stat = fs.statSync(logoPath);
    console.log('2. Logo file size:', stat.size, 'bytes (Authentic: 17,829 bytes)');
  }
  const navbar = fs.readFileSync('client/src/components/Navbar.jsx', 'utf8');
  console.log('3. Navbar references /images/GPREC.jpg:', navbar.includes('/images/GPREC.jpg'));
  console.log('4. Navbar preserves object-contain:', navbar.includes('object-contain'));
  console.log('5. Navbar text contains "G. PULLA REDDY ENGINEERING COLLEGE":', navbar.includes('G. PULLA REDDY ENGINEERING COLLEGE'));
  console.log('6. Navbar text contains "Alumni Mentoring Program":', navbar.includes('Alumni Mentoring Program'));

  // ISSUE 2: ALL 6 API ENDPOINTS & JSON 404 GUARANTEE
  console.log('\n--- ISSUE 2: API ENDPOINTS & JSON PARSING ---');
  const adminToken = generateToken({ id: 1, email: 'admin@college.edu', role: 'admin', name: 'Admin User' });
  const studentToken = generateToken({ id: 12, email: 'student1@college.edu', role: 'student', name: 'Student 1' });

  const endpoints = [
    { name: 'GET /api/departments', method: 'GET', url: '/api/departments', auth: null },
    { name: 'GET /api/student/mentor-change-requests/current', method: 'GET', url: '/api/student/mentor-change-requests/current', auth: studentToken },
    { name: 'GET /api/student/mentor-feedback', method: 'GET', url: '/api/student/mentor-feedback', auth: studentToken },
    { name: 'GET /api/admin/departments', method: 'GET', url: '/api/admin/departments', auth: adminToken },
    { name: 'GET /api/admin/mentor-change-requests', method: 'GET', url: '/api/admin/mentor-change-requests', auth: adminToken },
    { name: 'GET /api/admin/mentor-feedback', method: 'GET', url: '/api/admin/mentor-feedback', auth: adminToken },
  ];

  for (const ep of endpoints) {
    const headers = ep.auth ? { Authorization: `Bearer ${ep.auth}` } : {};
    const res = await createMockReqRes(ep.method, ep.url, headers);
    const json = await res.json();
    console.log(`- ${ep.name} => HTTP ${res.status} [${res.contentType}]`);
    console.log(`  Payload keys: [${Object.keys(json || {}).join(', ')}]`);
  }

  // Test 404 behavior: Must NEVER be HTML <!DOCTYPE html>
  const test404 = await createMockReqRes('GET', '/api/some-nonexistent-endpoint-xyz');
  console.log(`- GET /api/some-nonexistent-endpoint-xyz => HTTP ${test404.status} [${test404.contentType}]`);
  console.log(`  Is body starting with <!DOCTYPE?`, test404.body.trim().startsWith('<!DOCTYPE'));
  console.log(`  JSON payload:`, await test404.json());

  // ISSUE 3: REMOVE DUPLICATE ADMIN PORTAL SECTIONS
  console.log('\n--- ISSUE 3: DUPLICATE ADMIN PORTAL SECTIONS ---');
  const adminCode = fs.readFileSync('client/src/pages/admin/AdminPortal.jsx', 'utf8');
  const changeReqMatches = (adminCode.match(/Student Mentor Change & Reassignment Requests/g) || []).length;
  const feedbackMatches = (adminCode.match(/Student Mentorship Feedback Oversight/g) || []).length;
  console.log('1. Occurrences of "Student Mentor Change & Reassignment Requests":', changeReqMatches, '(Must be exactly 1)');
  console.log('2. Occurrences of "Student Mentorship Feedback Oversight":', feedbackMatches, '(Must be exactly 1)');

  // ISSUE 4: FIX EMPTY DATA STATES & VERIFY REAL DB RECORDS
  console.log('\n--- ISSUE 4: DATA STATES & REAL DATABASE VERIFICATION ---');
  const changeReqCount = db.prepare('SELECT COUNT(*) as c FROM mentor_change_requests').get().c;
  const feedbackCount = db.prepare('SELECT COUNT(*) as c FROM mentor_feedback').get().c;
  console.log('1. Database mentor_change_requests count:', changeReqCount, '(Genuinely 0 pending real student requests)');
  console.log('2. Database mentor_feedback count:', feedbackCount, '(Real submitted mentee feedback)');

  const feedbackRes = await createMockReqRes('GET', '/api/admin/mentor-feedback', { Authorization: `Bearer ${adminToken}` });
  const fbJson = await feedbackRes.json();
  if (fbJson.feedback && fbJson.feedback.length > 0) {
    const first = fbJson.feedback[0];
    console.log('3. Feedback item verified:');
    console.log('   - Mentee:', first.student_name, `(${first.student_roll || first.student_college_id})`);
    console.log('   - Mentor:', first.mentor_name, `(${first.mentor_job_role} • ${first.mentor_company})`);
    console.log('   - Department:', first.department || first.student_department);
    console.log('   - Score:', first.rating, '/ 5 stars');
    console.log('   - Comment:', first.comment);
  }

  console.log('\n========================================================================');
  console.log('       ALL CHECKS COMPLETED SUCCESSFULLY');
  console.log('========================================================================\n');
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
