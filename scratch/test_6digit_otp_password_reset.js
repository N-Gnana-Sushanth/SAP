import assert from 'node:assert';
import { db } from '../server/db.js';
import { getLatestMailForTesting, clearTestMailbox, isSmtpConfigured } from '../server/services/emailService.js';
import { comparePassword, hashPassword } from '../server/auth.js';

const BASE_URL = 'http://localhost:5000';
const TEST_EMAIL = 'student2@college.edu';

async function runOtpTests() {
  console.log('========================================================================');
  console.log('     6-DIGIT EMAIL OTP PASSWORD RESET VERIFICATION TEST SUITE           ');
  console.log('========================================================================\n');

  let passed = 0;
  let total = 0;

  async function test(title, fn) {
    total++;
    process.stdout.write(`Test ${total}: ${title} ... `);
    try {
      await fn();
      passed++;
      console.log('PASSED (OK)');
    } catch (err) {
      console.log('FAILED ❌');
      console.error('   Error:', err.message);
      throw err;
    }
  }

  // Backup original student2 password hash to ensure 100% data preservation
  const originalStudent2 = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(TEST_EMAIL);
  assert.ok(originalStudent2, 'student2@college.edu must exist in database');
  const originalHash = originalStudent2.password_hash;

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Registered email receives an OTP
    // -------------------------------------------------------------------------
    await test('Registered email receives 6-digit OTP via email service', async () => {
      clearTestMailbox();

      // Clean up previous test OTPs for this email so cooldown doesn't block
      db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);

      const res = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(data.message);
      // Plaintext OTP MUST NEVER be in the response
      assert.strictEqual(data.otp, undefined, 'OTP must not be returned in API response');
      assert.strictEqual(data.resetToken, undefined, 'Reset token must not be returned in API response');

      const mail = getLatestMailForTesting(TEST_EMAIL);
      assert.ok(mail, 'Email must be sent to registered user');
      assert.strictEqual(mail.to.toLowerCase(), TEST_EMAIL.toLowerCase());
      assert.match(mail.subject, /\d{6}/, 'Subject must reference 6-digit code');
      assert.ok(mail.otp, 'Dev mailbox received raw OTP for assertion');
      assert.strictEqual(mail.otp.length, 6, 'OTP must be 6 digits');
      assert.match(mail.otp, /^\d{6}$/, 'OTP must be numeric');

      // Database verification
      const record = db.prepare('SELECT * FROM password_reset_otps WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1').get(TEST_EMAIL);
      assert.ok(record, 'Database record must be created');
      assert.strictEqual(record.is_verified, 0);
      assert.strictEqual(record.is_consumed, 0);
      assert.ok(record.otp_hash.includes(':'), 'OTP must be stored as salt-hash pair');
      assert.notStrictEqual(record.otp_hash, mail.otp, 'Plaintext OTP must NOT be stored in DB');

      // Expiry window must be ~5 minutes from creation
      const expiryDiffMs = new Date(record.expires_at).getTime() - Date.now();
      assert.ok(expiryDiffMs >= 4.5 * 60 * 1000 && expiryDiffMs <= 5.1 * 60 * 1000, 'Expiry must be ~5 minutes');
    });

    // -------------------------------------------------------------------------
    // TEST 2: OTP is accepted before expiry
    // -------------------------------------------------------------------------
    let verifiedResetToken = null;
    await test('OTP is accepted before expiry and yields reset authorization token', async () => {
      const mail = getLatestMailForTesting(TEST_EMAIL);
      assert.ok(mail && mail.otp);

      const res = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: mail.otp })
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(data.resetToken, 'Single-use reset authorization token must be returned');
      verifiedResetToken = data.resetToken;

      const record = db.prepare('SELECT * FROM password_reset_otps WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1').get(TEST_EMAIL);
      assert.strictEqual(record.is_verified, 1, 'Record must be marked verified');
      assert.ok(record.reset_token_hash, 'Reset token hash must be stored');
    });

    // -------------------------------------------------------------------------
    // TEST 3: Incorrect and expired OTPs are rejected
    // -------------------------------------------------------------------------
    await test('Incorrect OTP is rejected with remaining attempt count', async () => {
      // Clear previous and request fresh OTP
      db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);

      const resReq = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });
      assert.strictEqual(resReq.status, 200);

      // Submit incorrect OTP
      const res = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: '000000' })
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.match(data.error, /incorrect.*4 attempt/i);
    });

    await test('Expired OTP is rejected', async () => {
      // Artificially expire the active record
      db.prepare(`
        UPDATE password_reset_otps 
        SET expires_at = datetime('now', '-1 minute')
        WHERE LOWER(email) = LOWER(?) AND is_consumed = 0
      `).run(TEST_EMAIL);

      const mail = getLatestMailForTesting(TEST_EMAIL);
      const res = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: mail.otp })
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.match(data.error, /expired/i);
    });

    // -------------------------------------------------------------------------
    // TEST 4: OTP cannot be reused
    // -------------------------------------------------------------------------
    await test('OTP cannot be reused once verified or consumed', async () => {
      // Request fresh
      db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);
      await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });

      const mail = getLatestMailForTesting(TEST_EMAIL);

      // 1st verification: succeeds
      const res1 = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: mail.otp })
      });
      assert.strictEqual(res1.status, 200);

      // 2nd verification: must fail (already verified / cannot verify again)
      const res2 = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: mail.otp })
      });
      assert.strictEqual(res2.status, 400);
    });

    // -------------------------------------------------------------------------
    // TEST 5: Too many attempts invalidate the OTP
    // -------------------------------------------------------------------------
    await test('5 failed attempts invalidate the OTP permanently', async () => {
      db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);
      await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });

      const mail = getLatestMailForTesting(TEST_EMAIL);

      // Attempt 1 to 4: wrong code
      for (let i = 1; i <= 4; i++) {
        const resFail = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: TEST_EMAIL, otp: '111111' })
        });
        assert.strictEqual(resFail.status, 400);
      }

      // Attempt 5: wrong code - triggers invalidation
      const res5 = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: '111111' })
      });
      assert.strictEqual(res5.status, 400);
      const data5 = await res5.json();
      assert.match(data5.error, /maximum.*exceeded.*invalidated/i);

      // Attempt 6 with CORRECT code: must be rejected because code is invalidated
      const resAfterInvalid = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: mail.otp })
      });
      assert.strictEqual(resAfterInvalid.status, 400);
    });

    // -------------------------------------------------------------------------
    // TEST 6: Resending an OTP invalidates the previous one
    // -------------------------------------------------------------------------
    await test('Resending an OTP invalidates the previous code', async () => {
      db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);

      // 1st request
      await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });
      const mail1 = getLatestMailForTesting(TEST_EMAIL);
      const otp1 = mail1.otp;

      // Fast-forward cooldown for testing
      db.prepare(`UPDATE password_reset_otps SET created_at = datetime('now', '-65 seconds') WHERE LOWER(email) = LOWER(?)`).run(TEST_EMAIL);

      // 2nd request (resend)
      await fetch(`${BASE_URL}/api/auth/resend-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });
      const mail2 = getLatestMailForTesting(TEST_EMAIL);
      const otp2 = mail2.otp;

      assert.notStrictEqual(otp1, otp2, 'New OTP should be generated');

      // Attempting to verify otp1 must fail
      const resOld = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: otp1 })
      });
      assert.strictEqual(resOld.status, 400);

      // Verifying otp2 must succeed
      const resNew = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: otp2 })
      });
      assert.strictEqual(resNew.status, 200);
      const dataNew = await resNew.json();
      assert.ok(dataNew.resetToken);
    });

    // -------------------------------------------------------------------------
    // TEST 7: Password reset impossible without successful OTP verification
    // -------------------------------------------------------------------------
    await test('Password reset impossible with fake or unverified token', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'completely-fake-unauthorized-reset-token',
          new_password: 'NewPassword@2026',
          confirm_password: 'NewPassword@2026'
        })
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.match(data.error, /invalid|expired|unauthorized/i);
    });

    // -------------------------------------------------------------------------
    // TEST 8 & 9: Successful reset updates password hash & login verification
    // -------------------------------------------------------------------------
    const NEW_PASSWORD = 'UpdatedPassword@2026';

    await test('Successful reset updates password hash and validates new/old credentials', async () => {
      db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);

      // Request OTP
      await fetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL })
      });
      const mail = getLatestMailForTesting(TEST_EMAIL);

      // Verify OTP
      const resVerify = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, otp: mail.otp })
      });
      assert.strictEqual(resVerify.status, 200);
      const { resetToken } = await resVerify.json();

      // Reset Password
      const resReset = await fetch(`${BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          new_password: NEW_PASSWORD,
          confirm_password: NEW_PASSWORD
        })
      });
      assert.strictEqual(resReset.status, 200);

      // 1. Verify OLD password no longer works
      const resOldLogin = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, password: 'Mentoring@2024' })
      });
      assert.strictEqual(resOldLogin.status, 401, 'Old password must be rejected');

      // 2. Verify NEW password works
      const resNewLogin = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, password: NEW_PASSWORD })
      });
      assert.strictEqual(resNewLogin.status, 200, 'New password must authenticate');
      const loginData = await resNewLogin.json();
      assert.ok(loginData.token);
      assert.strictEqual(loginData.user.email.toLowerCase(), TEST_EMAIL.toLowerCase());

      // 3. Reset authorization cannot be reused
      const resReuseReset = await fetch(`${BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          new_password: 'AnotherPassword@2026',
          confirm_password: 'AnotherPassword@2026'
        })
      });
      assert.strictEqual(resReuseReset.status, 400, 'Reset token cannot be reused');
    });

    // -------------------------------------------------------------------------
    // TEST 10: Existing roles, permissions, and features intact
    // -------------------------------------------------------------------------
    await test('Existing roles, permissions, and assignments intact', async () => {
      // Check admin login
      const adminLogin = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@college.edu', password: 'Admin@College2024' })
      });
      assert.strictEqual(adminLogin.status, 200);

      // Check faculty dashboard
      const facLogin = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'faculty1@college.edu', password: 'Mentoring@2024' })
      });
      assert.strictEqual(facLogin.status, 200);
      const facData = await facLogin.json();

      const facDash = await fetch(`${BASE_URL}/api/faculty/dashboard`, {
        headers: { Authorization: `Bearer ${facData.token}` }
      });
      assert.strictEqual(facDash.status, 200);
      const facDashData = await facDash.json();
      assert.strictEqual(facDashData.faculty.department, 'Computer Science & Engineering');

      // Check mentor assignments count
      const count = db.prepare("SELECT COUNT(*) as c FROM mentor_assignments WHERE status = 'active'").get().c;
      assert.ok(count >= 9, 'Active mentor assignments preserved');
    });

  } finally {
    // Restore original password hash for student2 so no real user data is permanently modified
    db.prepare('UPDATE users SET password_hash = ? WHERE email = ?').run(originalHash, TEST_EMAIL);
    db.prepare('DELETE FROM password_reset_otps WHERE LOWER(email) = LOWER(?)').run(TEST_EMAIL);
    console.log(`\n✔ Cleaned test records & restored original password hash for ${TEST_EMAIL}`);
  }

  console.log('\n========================================================================');
  console.log(`   ALL ${passed} OF ${total} TESTS PASSED SUCCESSFULLY (100% PASS RATE)     `);
  console.log('========================================================================\n');
}

runOtpTests().catch((err) => {
  console.error('\nTest execution failed:', err);
  process.exit(1);
});
