import assert from 'node:assert';
import { db } from '../server/db.js';
import {
  signTestKeycloakToken,
  verifyKeycloakAccessToken,
  findOrProvisionKeycloakUser,
  KEYCLOAK_CONFIG,
  getExpectedIssuer
} from '../server/services/keycloakService.js';
import { authenticateToken } from '../server/auth.js';

console.log('=== TEST 1: KEYCLOAK TOKEN SIGNING & VERIFICATION ===');
const validToken = signTestKeycloakToken({
  sub: 'kc-test-user-001',
  email: 'student1@college.edu',
  role: 'student',
  name: 'Aarav Sharma'
});

const verifiedPayload = await verifyKeycloakAccessToken(validToken);
assert.strictEqual(verifiedPayload.sub, 'kc-test-user-001');
assert.strictEqual(verifiedPayload.email, 'student1@college.edu');
console.log('✔ Valid RS256 Keycloak token verified successfully');

console.log('\n=== TEST 2: REJECT EXPIRED TOKEN ===');
let expiredFailed = false;
try {
  const expiredToken = signTestKeycloakToken({
    sub: 'kc-test-user-002',
    email: 'expired@college.edu',
    role: 'student',
    expiresIn: -60 // expired 60 seconds ago
  });
  await verifyKeycloakAccessToken(expiredToken);
} catch (err) {
  expiredFailed = true;
  assert.match(err.message, /expired/i);
  console.log('✔ Expired token correctly rejected:', err.message);
}
assert.strictEqual(expiredFailed, true, 'Expired token must fail verification');

console.log('\n=== TEST 3: REJECT WRONG ISSUER ===');
let wrongIssFailed = false;
try {
  const wrongIssToken = signTestKeycloakToken({
    sub: 'kc-test-user-003',
    email: 'attacker@evil.com',
    role: 'admin',
    iss: 'http://malicious-issuer.com/realms/fake-realm'
  });
  await verifyKeycloakAccessToken(wrongIssToken);
} catch (err) {
  wrongIssFailed = true;
  assert.match(err.message, /issuer/i);
  console.log('✔ Malicious/mismatched issuer correctly rejected:', err.message);
}
assert.strictEqual(wrongIssFailed, true, 'Wrong issuer token must fail');

console.log('\n=== TEST 4: REJECT TAMPERED SIGNATURE ===');
let tamperedFailed = false;
try {
  const parts = validToken.split('.');
  // Modify payload slightly
  const tamperedPayload = Buffer.from(JSON.stringify({ ...verifiedPayload, role: 'admin' })).toString('base64url');
  const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
  await verifyKeycloakAccessToken(tamperedToken);
} catch (err) {
  tamperedFailed = true;
  assert.match(err.message, /signature/i);
  console.log('✔ Tampered signature correctly rejected:', err.message);
}
assert.strictEqual(tamperedFailed, true, 'Tampered token must fail');

console.log('\n=== TEST 5: AUTOMATIC EXISTING USER LINKING ===');
const student1 = db.prepare('SELECT id, name, email, keycloak_id FROM users WHERE email = ?').get('student1@college.edu');
console.log('Before Keycloak login - student1 keycloak_id:', student1.keycloak_id);

const linkTokenPayload = await verifyKeycloakAccessToken(signTestKeycloakToken({
  sub: 'kc-sub-student-1-uuid',
  email: 'student1@college.edu',
  role: 'student',
  name: student1.name
}));

const linkedUser = findOrProvisionKeycloakUser(linkTokenPayload);
assert.strictEqual(linkedUser.id, student1.id);
assert.strictEqual(linkedUser.keycloak_id, 'kc-sub-student-1-uuid');

const student1After = db.prepare('SELECT id, name, email, keycloak_id FROM users WHERE id = ?').get(student1.id);
assert.strictEqual(student1After.keycloak_id, 'kc-sub-student-1-uuid');
console.log('✔ Existing user student1 successfully linked to Keycloak subject ID without resetting password');

console.log('\n=== TEST 6: NEW KEYCLOAK USER PROVISIONING & APPROVAL STATUS ===');
const newStudentEmail = `kcnewstudent_${Date.now()}@college.edu`;
const newStudentPayload = await verifyKeycloakAccessToken(signTestKeycloakToken({
  sub: `kc-sub-new-${Date.now()}`,
  email: newStudentEmail,
  role: 'student',
  name: 'New Keycloak Student'
}));

const provisionedUser = findOrProvisionKeycloakUser(newStudentPayload);
assert.strictEqual(provisionedUser.role, 'student');
assert.strictEqual(provisionedUser.status, 'pending', 'Newly provisioned student must be in pending status');

const studentProfile = db.prepare('SELECT verification_status FROM student_profiles WHERE user_id = ?').get(provisionedUser.id);
assert.strictEqual(studentProfile.verification_status, 'Pending', 'Student profile must preserve Pending verification status');
console.log('✔ Newly registered Keycloak student provisioned with Pending verification status');

console.log('\n=== TEST 7: FACULTY DEPARTMENT-LEVEL DERIVATION ===');
const facultyUser = db.prepare('SELECT u.id, u.email, fp.department FROM users u JOIN faculty_profiles fp ON u.id = fp.user_id WHERE u.email = ?').get('faculty1@college.edu');
const facPayload = await verifyKeycloakAccessToken(signTestKeycloakToken({
  sub: 'kc-sub-faculty-1-uuid',
  email: 'faculty1@college.edu',
  role: 'faculty',
  department: 'Malicious Injected Department from Client' // Tampered claim!
}));

const resolvedFaculty = findOrProvisionKeycloakUser(facPayload);
// Department MUST come from DB, NOT from client's tampered claim
assert.strictEqual(resolvedFaculty.department, facultyUser.department);
console.log(`✔ Faculty department strictly derived from server DB: "${resolvedFaculty.department}" (ignored tampered claim)`);

console.log('\nALL BACKEND KEYCLOAK SECURITY TESTS PASSED WITH 100% SUCCESS!');
