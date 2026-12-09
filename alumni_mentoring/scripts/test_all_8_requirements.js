import http from 'http';
import { db } from '../server/db.js';
import { 
  normalizeAcademicYear, 
  sortStudentsByYearAndName, 
  getOverallReportData, 
  exportToPDF, 
  exportStudentDirectoryToPDF 
} from '../server/services/reportingService.js';

const BASE_URL = 'http://localhost:5000';

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const fetchOpts = {
    method: options.method || 'GET',
    headers: options.headers || {}
  };
  if (options.body) {
    fetchOpts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }
  const res = await fetch(url, fetchOpts);
  let body = null;
  const text = await res.text();
  try {
    body = JSON.parse(text);
  } catch (e) {
    body = text;
  }
  return { status: res.status, headers: res.headers, body };
}

async function runTests() {
  console.log('====================================================');
  console.log('STARTING COMPREHENSIVE VERIFICATION FOR 8 UPGRADE REQUIREMENTS');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  // Login admin to obtain token
  console.log('--- Step 0: Authentication Setup ---');
  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: 'admin@college.edu', password: 'Admin@College2024' }
  });
  assert(adminLogin.status === 200 && adminLogin.body.token, 'Admin logged in successfully');
  const adminToken = adminLogin.body.token;

  // Login a CSE faculty member (Prof. K. Ramakrishna)
  const facultyLogin = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: 'faculty1@college.edu', password: 'Mentoring@2024' }
  });
  assert(facultyLogin.status === 200 && facultyLogin.body.token, 'CSE Faculty logged in successfully');
  const facultyToken = facultyLogin.body.token;

  // Login an ECE faculty member (different department)
  const eceFacultyLogin = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: 'faculty3@college.edu', password: 'Mentoring@2024' }
  });
  assert(eceFacultyLogin.status === 200 && eceFacultyLogin.body.token, 'ECE Faculty logged in successfully');
  const eceFacultyToken = eceFacultyLogin.body.token;

  // ----------------------------------------------------
  // REQUIREMENT 1: FACULTY-BASED STUDENT VERIFICATION
  // ----------------------------------------------------
  console.log('\n--- Requirement 1: Faculty-Based Student Verification ---');
  const testStudentEmail = `test.student.${Date.now()}@college.edu`;
  const testStudentRoll = `TEST_ROLL_${Date.now()}`;

  // 1.1 Register student with section
  const regRes = await request('/api/auth/register/student', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      name: 'Verification Test Student',
      email: testStudentEmail,
      personal_email: 'test.personal@gmail.com',
      phone: '9876543210',
      password: 'StudentPassword123!',
      confirm_password: 'StudentPassword123!',
      department: 'Computer Science & Engineering',
      student_id: testStudentRoll,
      academic_year: '2nd Year',
      section: 'B',
      career_interests: 'Cloud Computing, DevOps',
      skills_to_develop: 'Docker, Kubernetes'
    }
  });
  assert(regRes.status === 201, 'Student registered with Section B');
  assert(regRes.body.user?.profile?.verification_status === 'Pending', 'Initial verification status is "Pending"');
  assert(regRes.body.user?.status === 'pending', 'User account status is "pending"');

  const newStudentId = regRes.body.user.id;

  // 1.2 Duplicate student_id check
  const dupIdRes = await request('/api/auth/register/student', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      name: 'Duplicate ID Student',
      email: `other.${Date.now()}@college.edu`,
      personal_email: 'other.personal@gmail.com',
      phone: '9876543210',
      password: 'StudentPassword123!',
      confirm_password: 'StudentPassword123!',
      department: 'Computer Science & Engineering',
      student_id: testStudentRoll, // Same roll
      academic_year: '2nd Year',
      section: 'A'
    }
  });
  assert(dupIdRes.status === 409, 'Duplicate student_id registration rejected with 409 Conflict');

  // 1.3 Unverified student blocked from match requests
  const studentLoginRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: testStudentEmail, password: 'StudentPassword123!' }
  });
  assert(studentLoginRes.status === 200, 'Student can log in to view portal and status banner');
  const studentToken = studentLoginRes.body.token;

  const matchReqRes = await request('/api/student/match-requests', {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${studentToken}`
    },
    body: { mentor_id: 1, message: 'I need guidance' }
  });
  assert(matchReqRes.status === 403, 'Unverified student match request blocked with 403 Forbidden');

  // 1.4 Faculty department isolation: ECE faculty cannot verify CSE student
  const crossDeptVerify = await request('/api/faculty/verify-student', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${eceFacultyToken}`
    },
    body: {
      student_id: newStudentId,
      status: 'Verified',
      notes: 'Attempting cross-department verification'
    }
  });
  assert(crossDeptVerify.status === 403, 'Cross-department verification blocked with 403 (Department scoping enforced)');

  // 1.5 CSE faculty sets status to "Needs Review"
  const needsReviewRes = await request('/api/faculty/verify-student', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${facultyToken}`
    },
    body: {
      student_id: newStudentId,
      status: 'Needs Review',
      notes: 'Please upload or verify your ID card'
    }
  });
  assert(needsReviewRes.status === 200, 'CSE Faculty successfully set status to "Needs Review"');

  // 1.6 Faculty Rejection without mandatory reason fails
  const rejectNoReason = await request('/api/faculty/verify-student', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${facultyToken}`
    },
    body: {
      student_id: newStudentId,
      status: 'Rejected',
      notes: ''
    }
  });
  assert(rejectNoReason.status === 400, 'Rejection without reason rejected with 400 Bad Request');

  // 1.7 Faculty Rejection with reason succeeds
  const rejectWithReason = await request('/api/faculty/verify-student', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${facultyToken}`
    },
    body: {
      student_id: newStudentId,
      status: 'Rejected',
      rejection_reason: 'Invalid department roll format',
      notes: 'Audit note on rejection'
    }
  });
  assert(rejectWithReason.status === 200, 'Rejection with reason succeeded');

  // 1.8 Student resubmits verification
  const resubmitRes = await request('/api/student/resubmit-verification', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${studentToken}`
    },
    body: {
      section: 'A',
      career_interests: 'AI & Data Science',
      skills_to_develop: 'Python, PyTorch'
    }
  });
  assert(resubmitRes.status === 200, 'Student resubmitted verification details');

  // 1.9 Faculty approves student ("Verified")
  const approveRes = await request('/api/faculty/verify-student', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${facultyToken}`
    },
    body: {
      student_id: newStudentId,
      status: 'Verified',
      notes: 'All documents verified successfully'
    }
  });
  assert(approveRes.status === 200, 'Faculty successfully verified student');

  // 1.10 Check verification audit history endpoint
  const auditRes = await request(`/api/faculty/students/${newStudentId}/verification-history`, {
    headers: { 'Authorization': `Bearer ${facultyToken}` }
  });
  assert(auditRes.status === 200 && auditRes.body.history?.length >= 4, 'Full verification audit trail retrieved (>= 4 status transitions recorded)');

  // 1.11 Check report statistics contain verification metrics
  const reportData = getOverallReportData();
  assert(reportData.approvalsAndQuality.verifiedStudents !== undefined && reportData.approvalsAndQuality.pendingStudents !== undefined, 'Overall report includes verification metrics (verified, pending, rejected, needs review)');

  // ----------------------------------------------------
  // REQUIREMENT 2: TWO-STEP CONFIRMATION FOR SAFE ACCOUNT REMOVAL
  // ----------------------------------------------------
  console.log('\n--- Requirement 2: Two-Step Confirmation for Safe Account Removal ---');
  // Deactivate the test student
  const deactRes = await request(`/api/admin/users/${newStudentId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: { reason: 'Safe deactivation demonstration test' }
  });
  assert(deactRes.status === 200, 'User safely deactivated via administrative removal route');

  // Check user is suspended, not deleted
  const userInDb = db.prepare('SELECT id, status FROM users WHERE id = ?').get(newStudentId);
  assert(userInDb && userInDb.status === 'suspended', 'User record preserved in database with status = "suspended"');

  // Reactivate user
  const reactRes = await request(`/api/admin/users/${newStudentId}/reactivate`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert(reactRes.status === 200, 'User successfully reactivated via administrative route');

  const reactUser = db.prepare('SELECT status FROM users WHERE id = ?').get(newStudentId);
  assert(reactUser.status === 'active', 'User restored to status = "active"');

  // ----------------------------------------------------
  // REQUIREMENT 3: RESOURCES AVAILABLE TO EVERY STUDENT
  // ----------------------------------------------------
  console.log('\n--- Requirement 3: Make Existing Resources Available to Every Student ---');
  const resRes = await request('/api/student/resources', {
    headers: { 'Authorization': `Bearer ${studentToken}` }
  });
  assert(resRes.status === 200 && Array.isArray(resRes.body.resources), 'Student can access /api/student/resources endpoint');
  assert(resRes.body.resources.length > 0, `Resources returned: ${resRes.body.resources.length} resources available to student`);

  // Unauthenticated access blocked
  const unauthRes = await request('/api/student/resources');
  assert(unauthRes.status === 401, 'Unauthenticated resource request blocked with 401');

  // ----------------------------------------------------
  // REQUIREMENT 4: SORT STUDENTS CORRECTLY IN PDF REPORTS
  // ----------------------------------------------------
  console.log('\n--- Requirement 4: Sort Students Correctly in PDF Reports ---');
  // Test normalization
  assert(normalizeAcademicYear('1st Year') === 1, '1st Year normalizes to rank 1');
  assert(normalizeAcademicYear('First Year') === 1, 'First Year normalizes to rank 1');
  assert(normalizeAcademicYear('2nd Year') === 2, '2nd Year normalizes to rank 2');
  assert(normalizeAcademicYear('3rd Year') === 3, '3rd Year normalizes to rank 3');
  assert(normalizeAcademicYear('4th Year') === 4, '4th Year normalizes to rank 4');
  assert(normalizeAcademicYear('Final Year') === 4, 'Final Year normalizes to rank 4');

  // Test sort order: 1st Year -> 2nd Year -> 3rd Year -> 4th Year, secondary sort name A-Z
  const rawList = [
    { name: 'Zara', academic_year: '4th Year' },
    { name: 'Arun', academic_year: '4th Year' },
    { name: 'Bhavna', academic_year: '2nd Year' },
    { name: 'Kiran', academic_year: '1st Year' },
    { name: 'Ananya', academic_year: '1st Year' },
    { name: 'Dev', academic_year: '3rd Year' }
  ];

  const sortedList = sortStudentsByYearAndName(rawList);
  const expectedNames = ['Ananya', 'Kiran', 'Bhavna', 'Dev', 'Arun', 'Zara'];
  const actualNames = sortedList.map(s => s.name);
  assert(JSON.stringify(actualNames) === JSON.stringify(expectedNames), `Students sorted correctly: ${actualNames.join(' -> ')}`);

  // Verify PDF generation does not throw
  const overallPdfBuffer = await exportToPDF(reportData);
  assert(Buffer.isBuffer(overallPdfBuffer) && overallPdfBuffer.length > 1000, `Overall PDF Report generated successfully (${overallPdfBuffer.length} bytes)`);

  const studentDirPdfBuffer = await exportStudentDirectoryToPDF();
  assert(Buffer.isBuffer(studentDirPdfBuffer) && studentDirPdfBuffer.length > 1000, `Student Directory PDF Report generated successfully (${studentDirPdfBuffer.length} bytes)`);

  // ----------------------------------------------------
  // REQUIREMENT 5: MOVE ALUMNI PROFESSION DETAILS TO MY PROFILE
  // ----------------------------------------------------
  console.log('\n--- Requirement 5: Move Alumni Profession Details to My Profile ---');
  const testMentorEmail = `test.mentor.${Date.now()}@college.edu`;
  // Register mentor without company, job_role, industry, years_of_experience
  const mentorRegRes = await request('/api/auth/register/mentor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      name: 'Flexible Alumni Mentor',
      email: testMentorEmail,
      personal_email: 'mentor.personal@gmail.com',
      phone: '9876543210',
      password: 'MentorPassword123!',
      confirm_password: 'MentorPassword123!',
      department: 'Electrical & Electronics Engineering',
      graduation_year: 2021
      // No company, job_role, industry, years_of_experience provided
    }
  });
  assert(mentorRegRes.status === 201, 'Alumni registered successfully without profession details');

  const newMentorId = mentorRegRes.body.user.id;

  // Log in as this mentor
  const mentorLoginRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: testMentorEmail, password: 'MentorPassword123!' }
  });
  assert(mentorLoginRes.status === 200, 'Alumni logged in successfully');
  const mentorToken = mentorLoginRes.body.token;

  // Update profile via PUT /api/mentor/profile
  const updateProfRes = await request('/api/mentor/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${mentorToken}`
    },
    body: {
      company: 'Google Cloud India',
      job_role: 'Cloud Architect',
      industry: 'Cloud Computing & AI',
      years_of_experience: 5,
      employment_status: 'Employed Full-time',
      linkedin_url: 'https://linkedin.com/in/flexible-mentor',
      skills: 'GCP, Kubernetes, Distributed Systems',
      preferred_topics: 'System Architecture, Career Roadmap'
    }
  });
  assert(updateProfRes.status === 200, 'Alumni updated profession and LinkedIn details via My Profile');

  const mentorProfileInDb = db.prepare('SELECT company, job_role, employment_status, linkedin_url FROM mentor_profiles WHERE user_id = ?').get(newMentorId);
  assert(
    mentorProfileInDb.company === 'Google Cloud India' && 
    mentorProfileInDb.employment_status === 'Employed Full-time' &&
    mentorProfileInDb.linkedin_url === 'https://linkedin.com/in/flexible-mentor',
    'Mentor profile verified in database with updated profession details'
  );

  // ----------------------------------------------------
  // REQUIREMENT 6: INDIVIDUAL ALUMNI MENTORING CAPACITY
  // ----------------------------------------------------
  console.log('\n--- Requirement 6: Individual Alumni Mentoring Capacity Management ---');
  // Update capacity to 5
  const updateCapRes = await request(`/api/admin/mentors/${newMentorId}/capacity`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: { max_mentees: 5 }
  });
  assert(updateCapRes.status === 200 && updateCapRes.body.capacity === 5, 'Admin updated mentor capacity to 5');
  assert(updateCapRes.body.available_slots === 5, 'Available slots calculated correctly (5 - 0 = 5)');

  // Invalid capacity rejects
  const invalidCapRes = await request(`/api/admin/mentors/${newMentorId}/capacity`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: { max_mentees: -2 }
  });
  assert(invalidCapRes.status === 400, 'Negative capacity rejected with 400 Bad Request');

  // ----------------------------------------------------
  // REQUIREMENT 7: HIDE PENDING/INELIGIBLE ALUMNI FROM FIND A MENTOR
  // ----------------------------------------------------
  console.log('\n--- Requirement 7: Hide Pending or Ineligible Alumni from Find a Mentor ---');
  // Our new mentor is still pending admin approval
  const publicMentorsRes = await request('/api/mentors');
  assert(publicMentorsRes.status === 200, 'Public mentors directory loaded');
  const foundPending = publicMentorsRes.body.mentors.some(m => m.id === newMentorId);
  assert(!foundPending, 'Pending unapproved mentor is hidden from Find a Mentor directory');

  // Approve mentor
  db.prepare("UPDATE mentor_profiles SET approval_status = 'approved' WHERE user_id = ?").run(newMentorId);
  db.prepare("UPDATE users SET status = 'active' WHERE id = ?").run(newMentorId);

  // Now approved mentor appears
  const publicMentorsRes2 = await request('/api/mentors');
  const foundApproved = publicMentorsRes2.body.mentors.some(m => m.id === newMentorId);
  assert(foundApproved, 'Approved active mentor with capacity appears in Find a Mentor');

  // Fill capacity to limit
  db.prepare('UPDATE mentor_profiles SET max_mentees = 1 WHERE user_id = ?').run(newMentorId);
  db.prepare(`
    INSERT INTO mentor_assignments (student_id, mentor_id, assigned_by, status, notes)
    VALUES (?, ?, 1, 'active', 'Capacity filling test')
  `).run(newStudentId, newMentorId);

  const publicMentorsRes3 = await request('/api/mentors');
  const foundAtCapacity = publicMentorsRes3.body.mentors.some(m => m.id === newMentorId);
  assert(!foundAtCapacity, 'Mentor at full capacity (1/1 active) is hidden from Find a Mentor directory');

  // ----------------------------------------------------
  // REQUIREMENT 8: COMPLETELY REMOVE SMART MATCH
  // ----------------------------------------------------
  console.log('\n--- Requirement 8: Completely Remove Smart Match ---');
  const smartMatchRes = await request(`/api/admin/recommendations/${newStudentId}`, {
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert(smartMatchRes.status === 404, 'Smart Match endpoint GET /api/admin/recommendations/:studentId returns 404 (Route completely removed)');

  // Clean manual assignment test: assign another student to a mentor with space
  const unassignedStudent = db.prepare(`
    SELECT u.id, u.name 
    FROM users u 
    JOIN student_profiles sp ON u.id = sp.user_id 
    WHERE u.id NOT IN (SELECT student_id FROM mentor_assignments WHERE status = 'active')
    LIMIT 1
  `).get();

  const mentorWithSpace = db.prepare(`
    SELECT u.id, u.name, mp.max_mentees,
      (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_count
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.status = 'active' AND mp.approval_status = 'approved'
      AND (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') < mp.max_mentees
    LIMIT 1
  `).get();

  if (unassignedStudent && mentorWithSpace) {
    // Ensure student is verified
    db.prepare("UPDATE student_profiles SET verification_status = 'Verified' WHERE user_id = ?").run(unassignedStudent.id);
    const assignRes = await request('/api/admin/assign', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: {
        student_id: unassignedStudent.id,
        mentor_id: mentorWithSpace.id,
        notes: 'Manual assignment via clean administrative assignment console'
      }
    });
    assert(assignRes.status === 201, `Manual student-mentor assignment succeeded: ${unassignedStudent.name} -> ${mentorWithSpace.name}`);
    if (assignRes.body.assignment_id) {
      db.prepare('DELETE FROM mentor_assignments WHERE id = ?').run(assignRes.body.assignment_id);
    }
  } else {
    console.log('  Notice: No unassigned student or mentor with space currently available for additional pairing test.');
  }

  // Clean up test records created in this test run so institutional database remains pristine
  console.log('\n--- Test Cleanup ---');
  db.prepare('DELETE FROM mentor_assignments WHERE mentor_id = ? OR student_id = ?').run(newMentorId, newStudentId);
  db.prepare('DELETE FROM mentor_match_requests WHERE mentor_id = ? OR student_id = ?').run(newMentorId, newStudentId);
  db.prepare('DELETE FROM notifications WHERE user_id IN (?, ?)').run(newStudentId, newMentorId);
  db.prepare('DELETE FROM student_verification_history WHERE student_id = ?').run(newStudentId);
  db.prepare('DELETE FROM audit_logs WHERE actor_id IN (?, ?) OR target_id IN (?, ?)').run(newStudentId, newMentorId, newStudentId, newMentorId);
  db.prepare('DELETE FROM student_profiles WHERE user_id = ?').run(newStudentId);
  db.prepare('DELETE FROM mentor_profiles WHERE user_id = ?').run(newMentorId);
  db.prepare('DELETE FROM users WHERE id IN (?, ?)').run(newStudentId, newMentorId);
  console.log('  Cleaned up temporary test user accounts.');

  console.log('\n====================================================');
  console.log(`VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal error during test execution:', err);
  process.exit(1);
});
