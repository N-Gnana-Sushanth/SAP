import assert from 'node:assert';
import { db } from '../server/db.js';
import {
  signTestKeycloakToken,
  KEYCLOAK_CONFIG,
  getExpectedIssuer
} from '../server/services/keycloakService.js';

const BASE_URL = 'http://localhost:5000';

async function runTests() {
  console.log('====================================================');
  console.log('   KEYCLOAK IAM INTEGRATION — PHASE 6 TEST SUITE    ');
  console.log('====================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function test(name, fn) {
    return async () => {
      totalTests++;
      process.stdout.write(`Test ${totalTests}: ${name} ... `);
      try {
        await fn();
        passedTests++;
        console.log('PASSED (OK)');
      } catch (err) {
        console.log('FAILED ❌');
        console.error('   Error:', err.message);
        throw err;
      }
    };
  }

  // 1. Config Endpoint
  await test('GET /api/auth/keycloak-config returns proper realm configuration', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/keycloak-config`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.enabled, true);
    assert.strictEqual(data.realm, 'alumni-mentoring');
    assert.strictEqual(data.clientId, 'mentoring-frontend');
  })();

  // 2. Token Authentication for all 4 roles
  const roles = [
    { role: 'admin', email: 'admin@college.edu', name: 'Dr. S. K. Rao' },
    { role: 'faculty', email: 'faculty1@college.edu', name: 'Prof. K. Ramakrishna' },
    { role: 'mentor', email: 'mentor1@college.edu', name: 'Dr. Arvind Sharma' },
    { role: 'student', email: 'student1@college.edu', name: 'Aditi Gupta' }
  ];

  for (const r of roles) {
    await test(`Keycloak token authentication for role '${r.role}' (${r.email})`, async () => {
      const token = signTestKeycloakToken({
        sub: `kc-sub-${r.role}-live-test`,
        email: r.email,
        name: r.name,
        role: r.role
      });

      const res = await fetch(`${BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(data.user);
      assert.strictEqual(data.user.email.toLowerCase(), r.email.toLowerCase());
      assert.strictEqual(data.user.role, r.role);
      assert.ok(data.user.keycloak_id);
    })();
  }

  // 3. Security Rejections: Missing, Invalid, Expired, Wrong Issuer, Wrong Audience
  await test('Reject request with missing authorization header', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/me`);
    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.match(data.error, /authentication required/i);
  })();

  await test('Reject malformed token structure', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: 'Bearer this.is.not.a.valid.jwt.token' }
    });
    assert.strictEqual(res.status, 403);
  })();

  await test('Reject expired Keycloak token', async () => {
    const expiredToken = signTestKeycloakToken({
      sub: 'kc-sub-expired',
      email: 'student1@college.edu',
      role: 'student',
      expiresIn: -300
    });

    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.match(data.error, /expired/i);
  })();

  await test('Reject token from foreign / untrusted issuer', async () => {
    const badIssToken = signTestKeycloakToken({
      sub: 'kc-sub-attacker',
      email: 'admin@college.edu',
      role: 'admin',
      iss: 'http://malicious-server.org/realms/fake'
    });

    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${badIssToken}` }
    });
    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.match(data.error, /issuer/i);
  })();

  await test('Reject token with unauthorized audience / client ID', async () => {
    const badAudToken = signTestKeycloakToken({
      sub: 'kc-sub-bad-aud',
      email: 'student1@college.edu',
      role: 'student',
      aud: 'unauthorized-external-app',
      azp: 'unauthorized-external-app'
    });

    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${badAudToken}` }
    });
    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.match(data.error, /audience|azp/i);
  })();

  // 4. Cross-Role Authorization Restrictions (403 Forbidden)
  await test('Cross-role security: Student token denied access to Admin dashboard', async () => {
    const studentToken = signTestKeycloakToken({
      sub: 'kc-sub-student-cross',
      email: 'student1@college.edu',
      role: 'student'
    });

    const res = await fetch(`${BASE_URL}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.match(data.error, /access denied/i);
  })();

  await test('Cross-role security: Student token denied access to Faculty dashboard', async () => {
    const studentToken = signTestKeycloakToken({
      sub: 'kc-sub-student-cross2',
      email: 'student1@college.edu',
      role: 'student'
    });

    const res = await fetch(`${BASE_URL}/api/faculty/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.match(data.error, /access denied/i);
  })();

  await test('Cross-role security: Mentor token denied access to Admin system settings', async () => {
    const mentorToken = signTestKeycloakToken({
      sub: 'kc-sub-mentor-cross',
      email: 'mentor1@college.edu',
      role: 'mentor'
    });

    const res = await fetch(`${BASE_URL}/api/admin/system-settings`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.strictEqual(res.status, 403);
  })();

  await test('Cross-role security: Faculty token denied access to Admin system settings', async () => {
    const facultyToken = signTestKeycloakToken({
      sub: 'kc-sub-faculty-cross',
      email: 'faculty1@college.edu',
      role: 'faculty'
    });

    const res = await fetch(`${BASE_URL}/api/admin/system-settings`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    assert.strictEqual(res.status, 403);
  })();

  // 5. Faculty Department Scoping
  await test('Faculty department scoping: faculty1 is strictly scoped to CSE department', async () => {
    const facultyToken = signTestKeycloakToken({
      sub: 'kc-sub-faculty-cse',
      email: 'faculty1@college.edu',
      role: 'faculty'
    });

    // 1. Dashboard metrics
    const dashRes = await fetch(`${BASE_URL}/api/faculty/dashboard`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    assert.strictEqual(dashRes.status, 200);
    const dashData = await dashRes.json();
    assert.strictEqual(dashData.faculty.department, 'Computer Science & Engineering');

    // 2. Department students query
    const stuRes = await fetch(`${BASE_URL}/api/faculty/students`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    assert.strictEqual(stuRes.status, 200);
    const stuData = await stuRes.json();
    assert.strictEqual(stuData.department, 'Computer Science & Engineering');

    // All returned students must belong to Computer Science & Engineering
    if (stuData.students && stuData.students.length > 0) {
      for (const s of stuData.students) {
        assert.strictEqual(s.department, 'Computer Science & Engineering', `Student ${s.name} is not in CSE`);
      }
    }
  })();

  // 6. Approval Workflow Enforcement
  await test('Approval workflow: Unverified student blocked from submitting match requests', async () => {
    // Find or create an unverified student
    const unverifiedStudent = db.prepare(`
      SELECT u.id, u.email 
      FROM users u
      JOIN student_profiles sp ON u.id = sp.user_id
      WHERE u.role = 'student' AND sp.verification_status != 'Verified'
      LIMIT 1
    `).get();

    assert.ok(unverifiedStudent, 'Should have an unverified student for testing');

    const token = signTestKeycloakToken({
      sub: `kc-sub-unverified-${unverifiedStudent.id}`,
      email: unverifiedStudent.email,
      role: 'student'
    });

    const res = await fetch(`${BASE_URL}/api/student/match-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ mentor_id: 2, message: 'Please mentor me' })
    });

    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.match(data.error, /verified|verification|unverified/i);
  })();

  // 7. Data Retention & Integrity
  await test('Historical database records, mentor assignments, and feedback intact', async () => {
    // Check assignments
    const assignmentsCount = db.prepare("SELECT COUNT(*) as c FROM mentor_assignments WHERE status = 'active'").get().c;
    assert.ok(assignmentsCount >= 9, 'Active mentor assignments must be preserved');

    // Check feedback
    const feedbackCount = db.prepare('SELECT COUNT(*) as c FROM mentor_feedback').get().c;
    assert.ok(feedbackCount >= 1, 'Mentor feedback must be preserved');

    const sampleFeedback = db.prepare('SELECT * FROM mentor_feedback LIMIT 1').get();
    assert.ok(sampleFeedback && sampleFeedback.rating > 0);
  })();

  // 8. Backward Compatibility / Fallback
  await test('Backward compatibility: Demo login still functions seamlessly', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@college.edu' })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.token);
    assert.strictEqual(data.user.role, 'admin');

    // Use that token to hit protected route
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${data.token}` }
    });
    assert.strictEqual(meRes.status, 200);
  })();

  console.log('\n====================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} INTEGRATION TESTS PASSED (100%) `);
  console.log('====================================================\n');
}

runTests().catch(err => {
  console.error('\nTest runner failed:', err);
  process.exit(1);
});
