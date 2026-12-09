import { db, getFacultyPermissions } from './server/db.js';

async function verifyFacultyDemo() {
  console.log('================================================================');
  console.log('FACULTY DEMO COMPREHENSIVE VERIFICATION SUITE (10 ACCOUNTS)');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  // 1. CONFIRM EXACTLY 10 FACULTY ACCOUNTS
  console.log('\n--- 1. FACULTY ACCOUNT COUNTS & DB INTEGRITY ---');
  const facultyUsers = db.prepare(`
    SELECT u.id, u.name, u.email, u.status, fp.employee_id, fp.department, fp.designation, fp.phone
    FROM users u
    JOIN faculty_profiles fp ON u.id = fp.user_id
    WHERE u.role = 'faculty'
    ORDER BY u.id ASC
  `).all();

  assert(facultyUsers.length === 10, `Exactly 10 faculty accounts exist in database (found: ${facultyUsers.length})`);

  // Total DB users check
  const userCounts = db.prepare("SELECT role, COUNT(*) as c FROM users GROUP BY role").all();
  const adminCount = userCounts.find(r => r.role === 'admin')?.c || 0;
  const mentorCount = userCounts.find(r => r.role === 'mentor')?.c || 0;
  const studentCount = userCounts.find(r => r.role === 'student')?.c || 0;
  const totalCount = userCounts.reduce((acc, r) => acc + r.c, 0);

  assert(totalCount === 32, `Total users in database is 32 (found: ${totalCount})`);
  assert(adminCount === 1, `1 Administrator preserved`);
  assert(mentorCount === 10, `10 Alumni Mentors preserved`);
  assert(studentCount === 11, `11 Students preserved`);

  // Active assignments check
  const activeAssignments = db.prepare("SELECT COUNT(*) as c FROM mentor_assignments WHERE status = 'active'").get().c;
  assert(activeAssignments === 8, `Active mentorship assignments intact: ${activeAssignments} active`);

  // 2. CONFIRM EXISTING ACCOUNTS ARE PRESERVED
  console.log('\n--- 2. EXISTING FACULTY ACCOUNTS PRESERVATION ---');
  const fac1 = facultyUsers.find(f => f.email === 'faculty1@college.edu');
  const fac2 = facultyUsers.find(f => f.email === 'faculty2@college.edu');
  const fac3 = facultyUsers.find(f => f.email === 'faculty3@college.edu');

  assert(fac1 && fac1.name === 'Prof. K. Ramakrishna' && fac1.department === 'Computer Science & Engineering', 'Faculty 1 preserved: Prof. K. Ramakrishna (CSE)');
  assert(fac2 && fac2.name === 'Dr. M. Sunitha' && fac2.department === 'Data Science & AI', 'Faculty 2 preserved: Dr. M. Sunitha (DS & AI)');
  assert(fac3 && fac3.name === 'Prof. B. Suresh Kumar' && fac3.department === 'Electronics & Communication', 'Faculty 3 preserved: Prof. B. Suresh Kumar (ECE)');

  // 3. CONFIRM 7 NEW DEMO ACCOUNTS ADDED
  console.log('\n--- 3. NEW DEMO FACULTY ACCOUNTS VERIFICATION ---');
  const newDemoFacs = facultyUsers.filter(f => f.email.startsWith('faculty') && parseInt(f.email.replace('faculty', '')) >= 4);
  assert(newDemoFacs.length === 7, `7 new demo accounts added (found: ${newDemoFacs.length})`);

  for (let i = 4; i <= 10; i++) {
    const pad = i < 10 ? `0${i}` : `${i}`;
    const found = facultyUsers.find(f => f.email === `faculty${i}@college.edu`);
    assert(found !== undefined, `Faculty Demo ${pad} exists with email faculty${i}@college.edu`);
    assert(found?.name === `Faculty Demo ${pad}`, `Faculty ${i} has standard demo name 'Faculty Demo ${pad}'`);
    assert(found?.status === 'active', `Faculty ${i} status is active`);
    assert(found?.employee_id?.startsWith('GPREC-FAC-'), `Faculty ${i} has standard employee ID: ${found?.employee_id}`);
  }

  // 4. CONFIRM VALID DEPARTMENT DISTRIBUTION
  console.log('\n--- 4. VALID DEPARTMENT ASSIGNMENT & DISTRIBUTION ---');
  const validDepartments = [
    'Computer Science & Engineering',
    'Data Science & AI',
    'Electronics & Communication',
    'Information Technology',
    'Mechanical Engineering',
    'Civil Engineering',
    'Biotechnology & Bioengineering'
  ];

  const facultyByDept = {};
  for (const f of facultyUsers) {
    assert(validDepartments.includes(f.department), `Faculty ${f.name} assigned to valid department: ${f.department}`);
    facultyByDept[f.department] = (facultyByDept[f.department] || 0) + 1;
  }

  console.log('Department Distribution:');
  for (const dept of validDepartments) {
    console.log(`  - ${dept}: ${facultyByDept[dept] || 0} coordinator(s)`);
    assert((facultyByDept[dept] || 0) >= 1, `Department '${dept}' has at least 1 faculty coordinator assigned`);
  }

  // 5. HTTP API TESTS & ADMIN MANAGEMENT
  console.log('\n--- 5. HTTP API & ADMIN MANAGEMENT TESTS ---');
  const adminLoginRes = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@college.edu', password: 'Admin@College2024' })
  });
  const adminLoginData = await adminLoginRes.json();
  assert(adminLoginRes.ok && adminLoginData.token, 'Admin login succeeded and received token');
  const adminToken = adminLoginData.token;

  // Admin GET /api/admin/faculty
  const adminFacultyRes = await fetch('http://localhost:5000/api/admin/faculty', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const adminFacultyData = await adminFacultyRes.json();
  assert(adminFacultyRes.ok && adminFacultyData.faculty.length === 10, `Admin Portal retrieves all 10 faculty members (found: ${adminFacultyData.faculty?.length})`);

  // Verify fields present on all faculty
  const sampleFac = adminFacultyData.faculty[0];
  assert(
    sampleFac.id &&
    sampleFac.name &&
    sampleFac.employee_id &&
    sampleFac.department &&
    sampleFac.college_email &&
    sampleFac.user_status &&
    Array.isArray(sampleFac.permissions),
    'Admin Portal faculty records contain all required fields (ID, Name, Department, Email, Status, Permissions)'
  );

  // Admin can update faculty permissions
  const fac4 = adminFacultyData.faculty.find(f => f.email === 'faculty4@college.edu');
  assert(fac4 !== undefined, 'Faculty Demo 04 found in admin list');

  const updatePermRes = await fetch(`http://localhost:5000/api/admin/faculty/${fac4.id}/permissions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ permissions: ['view_department_records', 'track_verification_status', 'report_record_errors', 'export_department_reports'] })
  });
  assert(updatePermRes.ok, 'Admin successfully updated permissions for Faculty Demo 04');

  const refreshedPerms = getFacultyPermissions(fac4.id);
  assert(refreshedPerms.includes('export_department_reports') && refreshedPerms.length === 4, 'Updated permissions reflected in database');

  // Admin can set / reset faculty password
  const resetPassRes = await fetch(`http://localhost:5000/api/admin/faculty/${fac4.id}/password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ newPassword: 'NewFacultyPass@2024' })
  });
  assert(resetPassRes.ok, 'Admin successfully reset password for Faculty Demo 04');

  // Verify login with new password
  const fac4LoginNew = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'faculty4@college.edu', password: 'NewFacultyPass@2024' })
  });
  assert(fac4LoginNew.ok, 'Faculty Demo 04 logged in with updated password');

  // Reset back to demo standard password
  await fetch(`http://localhost:5000/api/admin/faculty/${fac4.id}/password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ newPassword: 'Mentoring@2024' })
  });

  // 6. DEPARTMENT DATA ISOLATION TESTS
  console.log('\n--- 6. DEPARTMENT DATA ISOLATION VERIFICATION ---');
  // Log in as Faculty Demo 06 (Civil Engineering)
  const fac6Login = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'faculty6@college.edu', password: 'Mentoring@2024' })
  });
  const fac6Data = await fac6Login.json();
  assert(fac6Login.ok && fac6Data.user.role === 'faculty', 'Faculty Demo 06 logged in successfully');
  const fac6Token = fac6Data.token;

  // Faculty Demo 06 queries /api/faculty/dashboard
  const fac6Dash = await fetch('http://localhost:5000/api/faculty/dashboard', {
    headers: { Authorization: `Bearer ${fac6Token}` }
  });
  const fac6DashData = await fac6Dash.json();
  assert(fac6DashData.faculty?.department === 'Civil Engineering', `Faculty Demo 06 dashboard scope is strictly 'Civil Engineering' (found: ${fac6DashData.faculty?.department})`);

  // Faculty Demo 06 queries /api/faculty/students
  const fac6Students = await fetch('http://localhost:5000/api/faculty/students', {
    headers: { Authorization: `Bearer ${fac6Token}` }
  });
  const fac6StuData = await fac6Students.json();
  assert(fac6StuData.department === 'Civil Engineering', `Faculty Demo 06 students query scoped to Civil Engineering`);
  assert(fac6StuData.students.every(s => s.department === 'Civil Engineering'), 'Department Isolation: 100% of returned students belong to Civil Engineering');

  // Attempt cross-department verification (Faculty 6 attempts to verify a CSE student)
  const cseStudent = db.prepare("SELECT u.id FROM users u JOIN student_profiles sp ON u.id = sp.user_id WHERE sp.department = 'Computer Science & Engineering'").get();
  assert(cseStudent !== undefined, 'Found sample CSE student');

  const crossDeptAttempt = await fetch('http://localhost:5000/api/faculty/verify-student', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fac6Token}` },
    body: JSON.stringify({ student_id: cseStudent.id, status: 'active', notes: 'Unauthorized cross-dept attempt' })
  });
  assert(crossDeptAttempt.status === 403, 'Cross-Department Violation blocked: HTTP 403 Forbidden returned');

  // 7. DEMO ACCOUNTS DIRECTORY ENDPOINT
  console.log('\n--- 7. DEMO ACCOUNTS DIRECTORY ENDPOINT ---');
  const demoAccountsRes = await fetch('http://localhost:5000/api/auth/demo-accounts');
  const demoAccountsData = await demoAccountsRes.json();
  assert(demoAccountsRes.ok, 'GET /api/auth/demo-accounts responds with HTTP 200 OK');

  const facultyInDemoModal = demoAccountsData.accounts.filter(a => a.role === 'faculty');
  assert(facultyInDemoModal.length === 10, `All 10 faculty accounts listed in demo switcher modal (found: ${facultyInDemoModal.length})`);

  console.log('\n================================================================');
  console.log(`FINAL FACULTY DEMO RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
  else process.exit(0);
}

verifyFacultyDemo().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
