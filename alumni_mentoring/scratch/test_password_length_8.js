process.env.NODE_ENV = 'test';
import { app, server } from '../server/index.js';
import { db } from '../server/db.js';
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
  console.log('--- TEST SUITE: 8-CHARACTER MINIMUM PASSWORD REQUIREMENT ---');

  // 1. Student Registration Password Length Enforcement
  await itAsync('Student registration rejects 7-character password with 400 and exact error message', async () => {
    const res = await apiFetch('/api/auth/register/student', {
      method: 'POST',
      body: {
        name: 'Pass Test Student 7',
        email: `student_pw7_${Date.now()}@gprec.ac.in`,
        personal_email: `student_p7_${Date.now()}@gmail.com`,
        student_id: `ROLL7_${Date.now()}`,
        department: 'CSE',
        academic_year: '3rd Year',
        phone: '9876543210',
        password: 'Pass123', // 7 chars
        confirm_password: 'Pass123',
        guidelines_accepted: true
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Password must be at least 8 characters long.');
  });

  await itAsync('Student registration accepts 8-character password with 201', async () => {
    const res = await apiFetch('/api/auth/register/student', {
      method: 'POST',
      body: {
        name: 'Pass Test Student 8',
        email: `student_pw8_${Date.now()}@gprec.ac.in`,
        personal_email: `student_p8_${Date.now()}@gmail.com`,
        student_id: `ROLL8_${Date.now()}`,
        department: 'CSE',
        academic_year: '3rd Year',
        phone: '9876543210',
        password: 'Pass1234', // 8 chars
        confirm_password: 'Pass1234',
        guidelines_accepted: true
      }
    });

    assert.strictEqual(res.status, 201);
    assert.ok(res.data.token);
  });

  // 2. Mentor Registration Password Length Enforcement
  await itAsync('Mentor registration rejects 7-character password with 400 and exact error message', async () => {
    const res = await apiFetch('/api/auth/register/mentor', {
      method: 'POST',
      body: {
        name: 'Pass Test Mentor 7',
        email: `mentor_pw7_${Date.now()}@gmail.com`,
        personal_email: `mentor_pw7_${Date.now()}@gmail.com`,
        professional_email: `mentor_pw7_${Date.now()}@company.com`,
        graduation_year: 2020,
        department: 'CSE',
        phone: '9876543210',
        current_role: 'Engineer',
        current_company: 'Tech Corp',
        password: 'Pass123', // 7 chars
        confirm_password: 'Pass123',
        guidelines_accepted: true
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Password must be at least 8 characters long.');
  });

  await itAsync('Mentor registration accepts 8-character password with 201', async () => {
    const res = await apiFetch('/api/auth/register/mentor', {
      method: 'POST',
      body: {
        name: 'Pass Test Mentor 8',
        email: `mentor_pw8_${Date.now()}@gmail.com`,
        personal_email: `mentor_pw8_${Date.now()}@gmail.com`,
        professional_email: `mentor_pw8_${Date.now()}@company.com`,
        graduation_year: 2020,
        department: 'CSE',
        phone: '9876543210',
        current_role: 'Engineer',
        current_company: 'Tech Corp',
        password: 'Pass1234', // 8 chars
        confirm_password: 'Pass1234',
        guidelines_accepted: true
      }
    });

    assert.strictEqual(res.status, 201);
    assert.ok(res.data.message);
  });

  // 3. Faculty Registration Password Length Enforcement
  await itAsync('Faculty registration rejects 7-character password with 400 and exact error message', async () => {
    const res = await apiFetch('/api/auth/register/faculty', {
      method: 'POST',
      body: {
        name: 'Pass Test Faculty 7',
        email: `faculty_pw7_${Date.now()}@gprec.ac.in`,
        employee_id: `EMP7_${Date.now()}`,
        department: 'CSE',
        designation: 'Assistant Professor',
        phone: '9876543210',
        password: 'Pass123', // 7 chars
        confirm_password: 'Pass123'
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Password must be at least 8 characters long.');
  });

  await itAsync('Faculty registration accepts 8-character password with 201', async () => {
    const res = await apiFetch('/api/auth/register/faculty', {
      method: 'POST',
      body: {
        name: 'Pass Test Faculty 8',
        email: `faculty_pw8_${Date.now()}@gprec.ac.in`,
        employee_id: `EMP8_${Date.now()}`,
        department: 'CSE',
        designation: 'Assistant Professor',
        phone: '9876543210',
        password: 'Pass1234', // 8 chars
        confirm_password: 'Pass1234'
      }
    });

    assert.strictEqual(res.status, 201);
    assert.ok(res.data.message);
  });

  // 4. Reset Password Endpoint Enforcement
  await itAsync('Reset password rejects 7-character password with 400 and exact error message', async () => {
    const res = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: 'fake-token-test-12345',
        new_password: 'Pass123', // 7 chars
        confirm_password: 'Pass123'
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Password must be at least 8 characters long.');
  });

  // 5. Admin Faculty Password Reset
  const adminUser = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
  assert.ok(adminUser, 'Admin user should exist');
  const adminToken = generateToken(adminUser);

  const facultyUser = db.prepare("SELECT * FROM users WHERE role = 'faculty' LIMIT 1").get();
  assert.ok(facultyUser, 'Faculty user should exist');

  await itAsync('Admin faculty password reset rejects 7-character password with 400 and exact error message', async () => {
    const res = await apiFetch(`/api/admin/faculty/${facultyUser.id}/password`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        newPassword: 'Pass123' // 7 chars
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Password must be at least 8 characters long.');
  });

  await itAsync('Admin faculty password reset accepts 8-character password with 200', async () => {
    const res = await apiFetch(`/api/admin/faculty/${facultyUser.id}/password`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        newPassword: 'NewPass8Char!'
      }
    });

    assert.strictEqual(res.status, 200);
    assert.ok(res.data.message.includes('securely updated'));
    assert.strictEqual(res.data.temporaryPassword, 'NewPass8Char!');
  });

  // 6. Authenticated Change Password Endpoint (PUT and POST)
  const studentUser = db.prepare("SELECT * FROM users WHERE role = 'student' LIMIT 1").get();
  assert.ok(studentUser, 'Student user should exist');
  // Set student password to a known hash for testing
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword('Mentoring@2024'), studentUser.id);
  const studentToken = generateToken(studentUser);

  await itAsync('Change password endpoint rejects 7-character new_password with 400 and exact error message', async () => {
    const res = await apiFetch('/api/auth/change-password', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        current_password: 'Mentoring@2024',
        new_password: 'Pass123', // 7 chars
        confirm_password: 'Pass123'
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Password must be at least 8 characters long.');
  });

  await itAsync('Change password endpoint rejects mismatching confirm_password', async () => {
    const res = await apiFetch('/api/auth/change-password', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        current_password: 'Mentoring@2024',
        new_password: 'ValidPassword123',
        confirm_password: 'DifferentPassword123'
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'New password and confirmation do not match.');
  });

  await itAsync('Change password endpoint rejects incorrect current_password', async () => {
    const res = await apiFetch('/api/auth/change-password', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        current_password: 'WrongCurrentPassword',
        new_password: 'ValidPassword123',
        confirm_password: 'ValidPassword123'
      }
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.error, 'Current password is incorrect.');
  });

  await itAsync('Change password endpoint accepts 8-character password with 200', async () => {
    const res = await apiFetch('/api/auth/change-password', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        current_password: 'Mentoring@2024',
        new_password: 'Pass1234', // 8 chars
        confirm_password: 'Pass1234'
      }
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.message, 'Password changed successfully.');
  });

  // Restore student password
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword('Mentoring@2024'), studentUser.id);
  // Restore faculty password
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword('Mentoring@2024'), facultyUser.id);

  // 7. Login with existing passwords still works (no forced resets)
  await itAsync('Existing demo login for admin continues working normally', async () => {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@college.edu',
        password: 'Admin@College2024'
      }
    });

    assert.strictEqual(res.status, 200);
    assert.ok(res.data.token);
    assert.strictEqual(res.data.user.role, 'admin');
  });

  await itAsync('Demo-login endpoint continues working normally without requiring password', async () => {
    const res = await apiFetch('/api/auth/demo-login', {
      method: 'POST',
      body: {
        email: 'admin@college.edu'
      }
    });

    assert.strictEqual(res.status, 200);
    assert.ok(res.data.token);
  });

  // 8. Static Frontend File Check: Zero occurrences of "Minimum 6 characters"
  it('Static file check: RegisterStudent.jsx contains placeholder="Minimum 8 characters" and minLength={8}', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/RegisterStudent.jsx'), 'utf8');
    assert.ok(content.includes('placeholder="Minimum 8 characters"'), 'Must have Minimum 8 characters placeholder');
    assert.ok(content.includes('minLength={8}'), 'Must have minLength={8}');
    assert.ok(!content.includes('Minimum 6 characters'), 'Must NOT have Minimum 6 characters');
    assert.ok(content.includes('Password must be at least 8 characters long.'), 'Must have 8-character error message');
  });

  it('Static file check: RegisterMentor.jsx contains placeholder="Minimum 8 characters" and minLength={8}', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/RegisterMentor.jsx'), 'utf8');
    assert.ok(content.includes('placeholder="Minimum 8 characters"'), 'Must have Minimum 8 characters placeholder');
    assert.ok(content.includes('minLength={8}'), 'Must have minLength={8}');
    assert.ok(!content.includes('Minimum 6 characters'), 'Must NOT have Minimum 6 characters');
    assert.ok(content.includes('Password must be at least 8 characters long.'), 'Must have 8-character error message');
  });

  it('Static file check: RegisterFaculty.jsx contains placeholder="Minimum 8 characters" and minLength={8}', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/RegisterFaculty.jsx'), 'utf8');
    assert.ok(content.includes('placeholder="Minimum 8 characters"'), 'Must have Minimum 8 characters placeholder');
    assert.ok(content.includes('minLength={8}'), 'Must have minLength={8}');
    assert.ok(!content.includes('Minimum 6 characters'), 'Must NOT have Minimum 6 characters');
    assert.ok(content.includes('Password must be at least 8 characters long.'), 'Must have 8-character error message');
  });

  it('Static file check: ForgotPassword.jsx contains placeholder="Minimum 8 characters" and minLength={8}', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/ForgotPassword.jsx'), 'utf8');
    assert.ok(content.includes('placeholder="Minimum 8 characters"'), 'Must have Minimum 8 characters placeholder');
    assert.ok(content.includes('minLength={8}'), 'Must have minLength={8}');
    assert.ok(!content.includes('Minimum 6 characters'), 'Must NOT have Minimum 6 characters');
    assert.ok(content.includes('Password must be at least 8 characters long.'), 'Must have 8-character error message');
  });

  it('Static file check: ResetPassword.jsx contains placeholder="Minimum 8 characters" and minLength={8}', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/ResetPassword.jsx'), 'utf8');
    assert.ok(content.includes('placeholder="Minimum 8 characters"'), 'Must have Minimum 8 characters placeholder');
    assert.ok(content.includes('minLength={8}'), 'Must have minLength={8}');
    assert.ok(!content.includes('Minimum 6 characters'), 'Must NOT have Minimum 6 characters');
    assert.ok(content.includes('Password must be at least 8 characters long.'), 'Must have 8-character error message');
  });

  it('Static file check: AdminPortal.jsx contains "Minimum 8 characters."', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'client/src/pages/admin/AdminPortal.jsx'), 'utf8');
    assert.ok(content.includes('Minimum 8 characters.'), 'Must have Minimum 8 characters in modal');
    assert.ok(!content.includes('Minimum 6 characters'), 'Must NOT have Minimum 6 characters');
    assert.ok(content.includes('Password must be at least 8 characters long.'), 'Must have 8-character error message');
  });

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  if (server && server.close) server.close();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
