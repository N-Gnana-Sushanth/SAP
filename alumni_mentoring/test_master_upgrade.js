import http from 'node:http';
import { db, initDatabase, getFacultyPermissions, setFacultyPermissions, getSetting, setSetting } from './server/db.js';
import { runSeed } from './server/seed.js';

async function runComprehensiveTests() {
  console.log('================================================================');
  console.log('STARTING COMPREHENSIVE MASTER UPGRADE VERIFICATION SUITE');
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

  // ------------------------------------------------------------
  // SECTION 1: DATABASE INTEGRITY & DATA PRESERVATION
  // ------------------------------------------------------------
  console.log('\n--- SECTION 1: DATABASE INTEGRITY & SEED VERIFICATION ---');

  // Purge any prior temporary test users
  const priorTestUsers = db.prepare("SELECT id FROM users WHERE email LIKE 'newfac%' OR email LIKE 'teststu%' OR email LIKE 'unauthorized%'").all();
  for (const u of priorTestUsers) {
    db.prepare('DELETE FROM audit_logs WHERE actor_id = ? OR admin_id = ?').run(u.id, u.id);
    db.prepare('DELETE FROM faculty_permissions WHERE faculty_user_id = ?').run(u.id);
    db.prepare('DELETE FROM faculty_profiles WHERE user_id = ?').run(u.id);
    db.prepare('DELETE FROM student_profiles WHERE user_id = ?').run(u.id);
    db.prepare('DELETE FROM mentor_profiles WHERE user_id = ?').run(u.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
  }

  const totalUsers = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
  const adminCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get().count;
  const mentorCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'mentor'").get().count;
  const studentCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get().count;
  const facultyCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'faculty'").get().count;

  assert(totalUsers >= 25, `Total database users preserved (found: ${totalUsers})`);
  assert(adminCount >= 1, `Administrator exists (count: ${adminCount})`);
  assert(mentorCount >= 10, `Alumni Mentors preserved (count: ${mentorCount})`);
  assert(studentCount >= 10, `Students preserved (count: ${studentCount})`);
  assert(facultyCount >= 3, `Faculty Coordinators seeded (count: ${facultyCount})`);

  // Verify faculty profiles & permissions
  const facultyRows = db.prepare(`
    SELECT u.id, u.name, u.email, fp.department, fp.designation 
    FROM users u 
    JOIN faculty_profiles fp ON u.id = fp.user_id 
    WHERE u.role = 'faculty'
  `).all();
  assert(facultyRows.length >= 3, `Faculty profiles properly linked (found: ${facultyRows.length})`);

  const fac1 = facultyRows.find(f => f.email === 'faculty1@college.edu');
  assert(fac1 && fac1.department === 'Computer Science & Engineering', `Faculty 1 department is CSE`);

  const fac1Perms = getFacultyPermissions(fac1.id);
  assert(fac1Perms.length >= 6, `Faculty 1 has granular permissions initialized (found: ${fac1Perms.length})`);
  assert(fac1Perms.includes('view_department_records'), `Faculty 1 has 'view_department_records' permission`);
  assert(fac1Perms.includes('export_department_reports'), `Faculty 1 has 'export_department_reports' permission`);

  // ------------------------------------------------------------
  // SECTION 2: REPORTING SERVICE ENGINE & EXPORT GENERATION
  // ------------------------------------------------------------
  console.log('\n--- SECTION 2: REPORTING SERVICE ENGINE VERIFICATION ---');

  const { getOverallReportData, getDepartmentReportData, exportToCSV, exportToExcel, exportToPDF } = await import('./server/services/reportingService.js');

  const overallData = getOverallReportData();
  assert(overallData && overallData.institutionOverview && overallData.departmentComparison, 'Overall report generates institutionOverview and departmentComparison breakdowns');
  assert(overallData.institutionOverview.totalStudents >= 10, `Overall report counts total students: ${overallData.institutionOverview.totalStudents}`);
  assert(overallData.institutionOverview.totalMentors >= 10, `Overall report counts total mentors: ${overallData.institutionOverview.totalMentors}`);
  assert(typeof overallData.mentoringStatistics.totalMentorCapacity === 'number', `Overall report computes total mentor capacity: ${overallData.mentoringStatistics.totalMentorCapacity}`);

  // Security check: No sensitive credentials in reports
  const overallJson = JSON.stringify(overallData);
  assert(!overallJson.includes('password_hash') && !overallJson.includes('$2a$'), 'Security Check: Overall report does NOT leak passwords or hashes');

  const deptData = getDepartmentReportData('Computer Science & Engineering');
  assert(deptData && deptData.department === 'Computer Science & Engineering', 'Department report generates for CSE');
  assert(deptData.students.length > 0, `Department report lists CSE students (count: ${deptData.students.length})`);
  assert(deptData.students.every(s => s.department === 'Computer Science & Engineering'), 'Strict Data Isolation: All returned students belong strictly to CSE');

  // Verify file export generators
  const csvStr = exportToCSV(overallData, 'overall');
  assert(typeof csvStr === 'string' && csvStr.includes('G. PULLA REDDY ENGINEERING COLLEGE'), 'CSV export generates valid text with official college header');

  const excelBuffer = await exportToExcel(overallData, 'overall');
  assert(Buffer.isBuffer(excelBuffer) && excelBuffer.length > 1000, `Excel (.xlsx) export generates valid buffer (size: ${excelBuffer.length} bytes)`);

  const pdfBuffer = await exportToPDF(overallData, 'overall');
  assert(Buffer.isBuffer(pdfBuffer) && pdfBuffer.slice(0, 4).toString() === '%PDF', `PDF export generates valid PDF document (%PDF magic bytes verified, size: ${pdfBuffer.length} bytes)`);

  // ------------------------------------------------------------
  // SECTION 3: HTTP API VERIFICATION
  // ------------------------------------------------------------
  console.log('\n--- SECTION 3: HTTP API & AUTHENTICATION ENDPOINTS ---');

  // Check if server is already listening on port 5000
  let serverRunning = false;
  try {
    const probe = await fetch('http://localhost:5000/api/mentors');
    if (probe.status < 500) serverRunning = true;
  } catch {}

  if (!serverRunning) {
    try {
      await import('./server/index.js');
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (err) {
      console.log('Server already bound or booted:', err.message);
    }
  } else {
    console.log('Verified server actively running on http://localhost:5000');
  }

  const BASE_URL = 'http://localhost:5000';

  // Helper fetch function
  const apiFetch = async (endpoint, options = {}) => {
    return await fetch(`${BASE_URL}${endpoint}`, options);
  };

  try {
    // 1. Admin Login
    const adminLogRes = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@college.edu', password: 'Admin@College2024' })
    });
    const adminLogData = await adminLogRes.json();
    assert(adminLogRes.ok && adminLogData.user.role === 'admin', 'Admin login successful');
    const adminToken = adminLogData.token;

    // 2. Faculty Login
    const facLogRes = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'faculty1@college.edu', password: 'Mentoring@2024' })
    });
    const facLogData = await facLogRes.json();
    assert(facLogRes.ok && facLogData.user.role === 'faculty', 'Faculty login successful');
    const facToken = facLogData.token;
    const facId = facLogData.user.id;

    // 3. Faculty Dashboard
    const facDashRes = await apiFetch('/api/faculty/dashboard', {
      headers: { Authorization: `Bearer ${facToken}` }
    });
    const facDashData = await facDashRes.json();
    assert(facDashRes.ok && facDashData.faculty?.department === 'Computer Science & Engineering', 'Faculty dashboard returns CSE departmental scope');
    assert(facDashData.faculty?.permissions?.length >= 6, 'Faculty dashboard returns active granular permissions');

    // 4. Strict Department Data Isolation
    const facStudentsRes = await apiFetch('/api/faculty/students', {
      headers: { Authorization: `Bearer ${facToken}` }
    });
    const facStudentsData = await facStudentsRes.json();
    assert(facStudentsRes.ok, 'Faculty students endpoint accessible');
    const nonCseStudents = facStudentsData.students.filter(s => s.department !== 'Computer Science & Engineering');
    assert(nonCseStudents.length === 0, `Department isolation: Faculty 1 sees 0 students outside CSE (found non-CSE: ${nonCseStudents.length})`);

    // 5. Verification Attempt on Foreign Department Student Blocked
    const foreignStudent = db.prepare("SELECT u.id, sp.department FROM users u JOIN student_profiles sp ON u.id = sp.user_id WHERE sp.department != 'Computer Science & Engineering' LIMIT 1").get();
    if (foreignStudent) {
      const verifyAttemptRes = await apiFetch('/api/faculty/verify-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facToken}` },
        body: JSON.stringify({ student_id: foreignStudent.id, status: 'approved' })
      });
      assert(verifyAttemptRes.status === 403, 'Department Data Isolation: Faculty cannot verify student from another department (HTTP 403 Forbidden)');
    }

    // 6. Record Error Reporting by Faculty
    const errorReportRes = await apiFetch('/api/faculty/error-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facToken}` },
      body: JSON.stringify({
        record_type: 'student',
        record_id: 1,
        issue_category: 'Academic Year Mismatch',
        description: 'Student listed as 3rd year but has completed all degree requirements.'
      })
    });
    const errorReportData = await errorReportRes.json();
    assert(errorReportRes.status === 201, 'Faculty successfully submits record error report to administrators');

    // 7. Admin Views Error Reports
    const adminErrorsRes = await apiFetch('/api/admin/error-reports', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminErrorsData = await adminErrorsRes.json();
    assert(adminErrorsRes.ok && adminErrorsData.reports.length > 0, `Admin successfully retrieves discrepancy reports (count: ${adminErrorsData.reports.length})`);

    // 8. Admin Faculty Management: View Faculty
    const adminFacultyRes = await apiFetch('/api/admin/faculty', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminFacultyData = await adminFacultyRes.json();
    assert(adminFacultyRes.ok && adminFacultyData.faculty.length >= 3, `Admin views all faculty coordinators (count: ${adminFacultyData.faculty.length})`);

    // 9. Admin Updates Faculty Granular Permissions
    const updatePermsRes = await apiFetch(`/api/admin/faculty/${facId}/permissions`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        permissions: ['view_department_records', 'track_verification_status'] // Revoke export permission temporarily
      })
    });
    assert(updatePermsRes.ok, 'Admin successfully updates faculty permissions in live database');

    // Verify revoked permission blocks faculty export endpoint
    const exportBlockedRes = await apiFetch('/api/faculty/reports/export?format=csv', {
      headers: { Authorization: `Bearer ${facToken}` }
    });
    assert(exportBlockedRes.status === 403, 'Granular Permissions: Faculty without export permission is blocked from downloading reports (HTTP 403 Forbidden)');

    // Restore full permissions for Faculty 1
    await apiFetch(`/api/admin/faculty/${facId}/permissions`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        permissions: [
          'view_department_records', 'track_verification_status', 'report_record_errors',
          'approve_student_records', 'approve_alumni_records', 'launch_mentoring_rounds',
          'match_students_mentors', 'manage_department_workflows', 'view_department_reports',
          'export_department_reports'
        ]
      })
    });

    // 10. Admin-Configurable Mentor Capacity with Reduction Warning
    const getCapRes = await apiFetch('/api/admin/settings/mentor-capacity', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const getCapData = await getCapRes.json();
    assert(getCapRes.ok && typeof getCapData.currentCapacity === 'number', `Admin retrieves mentor capacity (current: ${getCapData.currentCapacity})`);

    // Test reducing capacity to 1 without confirmation -> must return 409 requiresConfirmation
    const reduceCapRes = await apiFetch('/api/admin/settings/mentor-capacity', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ capacity: 1, confirmed: false })
    });
    const reduceCapData = await reduceCapRes.json();
    assert(reduceCapRes.status === 409 && reduceCapData.requiresConfirmation === true, 'Mentor Capacity: Reduction below existing allocations requires explicit admin confirmation (HTTP 409)');
    assert(Array.isArray(reduceCapData.affectedMentors) && reduceCapData.affectedMentors.length > 0, `Capacity warning lists affected mentors (count: ${reduceCapData.affectedMentors.length})`);

    // Verify that existing assignments are preserved regardless
    const activeAssignmentsCount = db.prepare("SELECT COUNT(*) as count FROM mentor_assignments WHERE status = 'active'").get().count;
    assert(activeAssignmentsCount >= 8, `Data preservation: Active student assignments remain intact (${activeAssignmentsCount} assignments)`);

    // 11. Student Registration Domain Policy Validation
    const randId = Date.now();
    const blockedDomainRes = await apiFetch('/api/auth/register/student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Unauthorized Domain Student',
        email: `unauthorized${randId}@gmail.com`, // Blocked domain
        personal_email: `unauthorized${randId}.pers@gmail.com`,
        student_id: `STU-DOM-${randId.toString().slice(-4)}`,
        department: 'Computer Science & Engineering',
        academic_year: '2nd Year',
        phone: '+91 99887 76655',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      })
    });
    assert(blockedDomainRes.status === 400, 'Security: Student registration with non-college email domain (@gmail.com) is rejected (HTTP 400)');

    // 12. Forgot Password & Password Reset Flow
    const forgotRes = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student1@college.edu' })
    });
    const forgotData = await forgotRes.json();
    assert(forgotRes.ok, 'Forgot password request succeeds with generic response');
    assert(forgotData.resetToken !== undefined, 'Single-use cryptographic reset token generated in auth_tokens');

    const resetToken = forgotData.resetToken;

    // Reset password with valid token
    const resetRes = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, new_password: 'NewSecurePassword@2024' })
    });
    assert(resetRes.ok, 'Password reset with cryptographic token succeeds');

    // Test token is single-use: Reusing resetToken must fail
    const reuseResetRes = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, new_password: 'AnotherPassword@2024' })
    });
    assert(reuseResetRes.status === 400, 'Security: Expired or already-used reset token is rejected (HTTP 400)');

    // Restore original password for student1
    const restoreRes = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student1@college.edu' })
    });
    const restoreData = await restoreRes.json();
    await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: restoreData.resetToken, new_password: 'Mentoring@2024' })
    });

    // 13. Faculty Registration Endpoint
    const facRegRes = await apiFetch('/api/auth/register/faculty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Prof. New Coordinator ${randId}`,
        email: `newfac${randId}@college.edu`,
        personal_email: `newfac${randId}.pers@gmail.com`,
        phone: '+91 91234 56789',
        employee_id: `FAC-${randId.toString().slice(-4)}`,
        department: 'Biotechnology & Bioengineering',
        designation: 'Assistant Professor',
        password: 'Password@123',
        confirm_password: 'Password@123'
      })
    });
    const facRegData = await facRegRes.json();
    assert(facRegRes.status === 201 && facRegData.user.role === 'faculty', 'Faculty registration endpoint succeeds and creates pending faculty profile');

    // Clean up temporary faculty user
    const cleanupTempFaculty = (uid) => {
      if (!uid) return;
      db.prepare('DELETE FROM audit_logs WHERE actor_id = ? OR admin_id = ?').run(uid, uid);
      db.prepare('DELETE FROM faculty_permissions WHERE faculty_user_id = ?').run(uid);
      db.prepare('DELETE FROM faculty_profiles WHERE user_id = ?').run(uid);
      db.prepare('DELETE FROM users WHERE id = ?').run(uid);
    };

    if (facRegData?.user?.id) {
      cleanupTempFaculty(facRegData.user.id);
    }

    // Also clean up any lingering test faculty
    const lingering = db.prepare("SELECT id FROM users WHERE email LIKE 'newfac%'").all();
    for (const l of lingering) {
      cleanupTempFaculty(l.id);
    }

    // ------------------------------------------------------------
    // SECTION 4: INSTITUTIONAL REPORTS & DIRECTORY DOWNLOADS SUITE
    // ------------------------------------------------------------
    console.log('\n--- SECTION 4: INSTITUTIONAL REPORTS & DIRECTORY DOWNLOADS SUITE ---');

    // 14. Report Center: Unauthenticated Download Access Blocked (Security Validation)
    const unauthExportRes = await apiFetch('/api/admin/reports/overall/export?format=pdf');
    assert(unauthExportRes.status === 401, 'Security: Direct report export without Authorization header returns HTTP 401 Unauthorized');

    const queryTokenExportRes = await apiFetch('/api/admin/reports/overall/export?format=pdf&token=bogus');
    assert(queryTokenExportRes.status === 401, 'Security: URL query param token without Bearer header is rejected (HTTP 401)');

    // 15. Report Center: Option 1 — Overall Reports Downloads with Bearer Token
    const overallPdfRes = await apiFetch('/api/admin/reports/overall/export?format=pdf', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(overallPdfRes.ok, 'Option 1 Overall Report PDF download succeeds with Bearer token');
    const overallPdfBuf = Buffer.from(await overallPdfRes.arrayBuffer());
    assert(overallPdfBuf.slice(0, 4).toString() === '%PDF', 'Overall Report PDF returns valid %PDF header');

    const overallXlsxRes = await apiFetch('/api/admin/reports/overall/export?format=excel', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(overallXlsxRes.ok, 'Option 1 Overall Report Excel (.xlsx) download succeeds with Bearer token');
    const overallXlsxBuf = Buffer.from(await overallXlsxRes.arrayBuffer());
    assert(overallXlsxBuf.length > 2000, `Overall Report Excel returns valid workbook buffer (${overallXlsxBuf.length} bytes)`);

    const overallCsvRes = await apiFetch('/api/admin/reports/overall/export?format=csv', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(overallCsvRes.ok, 'Option 1 Overall Report CSV download succeeds with Bearer token');
    const overallCsvText = await overallCsvRes.text();
    assert(overallCsvText.includes('G. PULLA REDDY ENGINEERING COLLEGE'), 'Overall Report CSV contains GPREC institution header');

    // 16. Report Center: Option 2 — Department-wise Reports Downloads
    const deptEnc = encodeURIComponent('Computer Science & Engineering');
    const deptPdfRes = await apiFetch(`/api/admin/reports/department/${deptEnc}/export?format=pdf`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deptPdfRes.ok, 'Option 2 Department-wise Report PDF download succeeds with Bearer token');
    const deptPdfBuf = Buffer.from(await deptPdfRes.arrayBuffer());
    assert(deptPdfBuf.slice(0, 4).toString() === '%PDF', 'Department Report PDF returns valid %PDF header');

    const deptXlsxRes = await apiFetch(`/api/admin/reports/department/${deptEnc}/export?format=excel`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deptXlsxRes.ok, 'Option 2 Department-wise Report Excel (.xlsx) download succeeds with Bearer token');

    const deptCsvRes = await apiFetch(`/api/admin/reports/department/${deptEnc}/export?format=csv`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deptCsvRes.ok, 'Option 2 Department-wise Report CSV download succeeds with Bearer token');

    // 17. Directory Tool 1: Student Directory API & Filtering
    const stuDirRes = await apiFetch('/api/admin/reports/students?department=Computer%20Science%20%26%20Engineering', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(stuDirRes.ok, 'Student Directory preview endpoint responds with HTTP 200 OK');
    const stuDirData = await stuDirRes.json();
    assert(stuDirData.success && Array.isArray(stuDirData.students), 'Student Directory returns array of students with count');
    assert(stuDirData.students.every(s => s.department === 'Computer Science & Engineering'), 'Student Directory correctly filters by department');

    // Student Directory File Exports (PDF, Excel, CSV)
    const stuPdfRes = await apiFetch('/api/admin/reports/students/export?format=pdf&department=Computer%20Science%20%26%20Engineering', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(stuPdfRes.ok, 'Student Directory PDF export succeeds');
    const stuPdfBuf = Buffer.from(await stuPdfRes.arrayBuffer());
    assert(stuPdfBuf.slice(0, 4).toString() === '%PDF', 'Student Directory PDF returns valid %PDF header');

    const stuXlsxRes = await apiFetch('/api/admin/reports/students/export?format=excel', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(stuXlsxRes.ok, 'Student Directory Excel (.xlsx) export succeeds');
    const stuXlsxBuf = Buffer.from(await stuXlsxRes.arrayBuffer());
    assert(stuXlsxBuf.length > 2000, `Student Directory Excel workbook generated (${stuXlsxBuf.length} bytes)`);

    const stuCsvRes = await apiFetch('/api/admin/reports/students/export?format=csv', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(stuCsvRes.ok, 'Student Directory CSV export succeeds');
    const stuCsvText = await stuCsvRes.text();
    assert(stuCsvText.includes('G. PULLA REDDY ENGINEERING COLLEGE') && stuCsvText.includes('Student ID'), 'Student Directory CSV contains collegiate header and Student ID columns');

    // 18. Directory Tool 2: Alumni Directory API & Filtering
    const almDirRes = await apiFetch('/api/admin/reports/mentors?approval=approved', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(almDirRes.ok, 'Alumni Directory preview endpoint responds with HTTP 200 OK');
    const almDirData = await almDirRes.json();
    assert(almDirData.success && Array.isArray(almDirData.mentors), 'Alumni Directory returns array of mentors with count');
    assert(almDirData.mentors.every(m => m.approval_status === 'approved'), 'Alumni Directory correctly filters by approval status');

    // Alumni Directory File Exports (PDF, Excel, CSV)
    const almPdfRes = await apiFetch('/api/admin/reports/mentors/export?format=pdf&approval=approved', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(almPdfRes.ok, 'Alumni Directory PDF export succeeds');
    const almPdfBuf = Buffer.from(await almPdfRes.arrayBuffer());
    assert(almPdfBuf.slice(0, 4).toString() === '%PDF', 'Alumni Directory PDF returns valid %PDF header');

    const almXlsxRes = await apiFetch('/api/admin/reports/mentors/export?format=excel', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(almXlsxRes.ok, 'Alumni Directory Excel (.xlsx) export succeeds');
    const almXlsxBuf = Buffer.from(await almXlsxRes.arrayBuffer());
    assert(almXlsxBuf.length > 2000, `Alumni Directory Excel workbook generated (${almXlsxBuf.length} bytes)`);

    const almCsvRes = await apiFetch('/api/admin/reports/mentors/export?format=csv', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(almCsvRes.ok, 'Alumni Directory CSV export succeeds');
    const almCsvText = await almCsvRes.text();
    assert(almCsvText.includes('G. PULLA REDDY ENGINEERING COLLEGE') && almCsvText.includes('Alumni ID'), 'Alumni Directory CSV contains collegiate header and Alumni ID columns');

  } catch (err) {
    console.error('API Verification error:', err);
    failed++;
  }

  console.log('\n================================================================');
  console.log(`FINAL MASTER VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runComprehensiveTests();
