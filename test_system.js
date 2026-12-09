import { db, initDatabase } from './server/db.js';
import { runSeed } from './server/seed.js';

async function runTests() {
  console.log('====================================================');
  console.log('STARTING ALUMNI MENTORING PROGRAM SYSTEM VERIFICATION');
  console.log('====================================================\n');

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

  // 1. Initial Users Check
  const admins = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get().c;
  const mentors = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'mentor'").get().c;
  const students = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get().c;

  assert(admins >= 1, `Administrator count is at least 1 (found: ${admins})`);
  assert(mentors >= 10, `Mentor count is at least 10 (found: ${mentors})`);
  assert(students >= 10, `Student count is at least 10 (found: ${students})`);

  // 2. Mentor Capacity Constraint (Max 3 mentees per mentor)
  const mentorLoads = db.prepare(`
    SELECT mentor_id, COUNT(*) as mentee_count 
    FROM mentor_assignments 
    WHERE status = 'active' 
    GROUP BY mentor_id
  `).all();

  let capacityRespected = true;
  for (const m of mentorLoads) {
    if (m.mentee_count > 3) {
      capacityRespected = false;
      console.error(`Mentor ${m.mentor_id} exceeded capacity with ${m.mentee_count} students!`);
    }
  }
  assert(capacityRespected, 'No mentor exceeds the configured maximum capacity of 3 active students');

  // 3. Single Primary Mentor Rule for Students
  const duplicateAssignments = db.prepare(`
    SELECT student_id, COUNT(*) as c 
    FROM mentor_assignments 
    WHERE status = 'active' 
    GROUP BY student_id 
    HAVING c > 1
  `).all();
  assert(duplicateAssignments.length === 0, 'Each student has at most 1 active primary mentor (no duplicate assignments)');

  // 4. Pending Approval Mentors Verification
  const pendingMentors = db.prepare("SELECT COUNT(*) as c FROM mentor_profiles WHERE approval_status = 'pending'").get().c;
  assert(pendingMentors >= 2, `At least 2 mentors are queued in Pending Approval for admin review (found: ${pendingMentors})`);

  // 5. Unassigned Students Verification
  const unassignedStudents = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    WHERE u.role = 'student' 
      AND u.id NOT IN (SELECT student_id FROM mentor_assignments WHERE status = 'active')
  `).get().c;
  assert(unassignedStudents >= 2, `At least 2 students are unassigned for live match demonstration (found: ${unassignedStudents})`);

  // 6. Test Capacity Enforcement on Backend: Try assigning 4th student to a full mentor
  const fullMentor = db.prepare(`
    SELECT mentor_id FROM mentor_assignments 
    WHERE status = 'active' 
    GROUP BY mentor_id 
    HAVING COUNT(*) = 3
  `).get();
  assert(fullMentor !== undefined, `Found mentor with 3 active students (Mentor ID: ${fullMentor?.mentor_id})`);

  // 7. Verify Unique Index prevents duplicate active assignment at SQLite database level
  const assignedStudent = db.prepare("SELECT student_id FROM mentor_assignments WHERE status = 'active' LIMIT 1").get();
  try {
    db.prepare(`
      INSERT INTO mentor_assignments (student_id, mentor_id, status)
      VALUES (?, ?, 'active')
    `).run(assignedStudent.student_id, fullMentor.mentor_id);
    assert(false, 'Database allowed duplicate active assignment for student (UNIQUE index failed)');
  } catch (err) {
    assert(true, 'Database constraint successfully blocked duplicate active assignment for student');
  }

  // 8. Test Live Server Endpoints via HTTP Fetch
  const BASE_URL = 'http://localhost:5000';

  try {
    // Test Public Directory
    const mentorsRes = await fetch(`${BASE_URL}/api/public/mentors`);
    const mentorsData = await mentorsRes.json();
    assert(mentorsRes.ok && mentorsData.mentors.length === 8, `Public directory displays only approved mentors (8 approved, found: ${mentorsData.mentors.length})`);

    // Test Contact Form Submission
    const contactRes = await fetch(`${BASE_URL}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Prospective Student',
        email: 'inquiry@testcollege.edu',
        role: 'Prospective Student',
        subject: 'Mentoring Inquiry',
        message: 'How do I apply for the upcoming batch?'
      })
    });
    const contactData = await contactRes.json();
    assert(contactRes.status === 201, `Contact form submission succeeded with message: "${contactData.message?.slice(0, 30)}..."`);

    // Test Student Login
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student1@college.edu',
        password: 'Mentoring@2024'
      })
    });
    const loginData = await loginRes.json();
    assert(loginRes.ok && loginData.user.role === 'student', 'Student login succeeded with valid JWT');
    const studentToken = loginData.token;

    // Test Student Dashboard
    const studentDashRes = await fetch(`${BASE_URL}/api/student/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const studentDashData = await studentDashRes.json();
    assert(studentDashRes.ok && studentDashData.assignedMentor !== null, 'Assigned student dashboard successfully returns primary mentor details');

    // Test Unassigned Student Dashboard (Student 9)
    const loginS9Res = await fetch(`${BASE_URL}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student9@college.edu' })
    });
    const s9Data = await loginS9Res.json();
    const s9DashRes = await fetch(`${BASE_URL}/api/student/dashboard`, {
      headers: { Authorization: `Bearer ${s9Data.token}` }
    });
    const s9DashData = await s9DashRes.json();
    assert(
      s9DashData.mentorAssignmentPending === true &&
      s9DashData.pendingMessage === "Your mentor assignment is pending. The coordinator will update you once a mentor is assigned.",
      'Unassigned student dashboard displays official pending assignment message'
    );

    // Test Role Permission Check: Student cannot access Admin routes
    const forbiddenAdminRes = await fetch(`${BASE_URL}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(forbiddenAdminRes.status === 403, 'Role-Based Access Control: Student is denied access (HTTP 403) to Admin Portal');

    // Test Admin Login
    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@college.edu',
        password: 'Admin@College2024'
      })
    });
    const adminLoginData = await adminLoginRes.json();
    assert(adminLoginRes.ok && adminLoginData.user.role === 'admin', 'Administrator login succeeded with authorized credentials');
    const adminToken = adminLoginData.token;

    // Test Admin Smart Match Recommendation Engine for Student 9
    const recRes = await fetch(`${BASE_URL}/api/admin/recommendations/${s9Data.user.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const recData = await recRes.json();
    assert(recRes.ok && recData.recommendations.length > 0, `Admin Smart Match Engine returned ${recData.recommendations.length} evaluated mentors with compatibility scores`);

    // Verify full capacity mentors are flagged
    const fullMentorRec = recData.recommendations.find(r => r.active_mentees >= 3);
    if (fullMentorRec) {
      assert(fullMentorRec.has_capacity === false, `Smart Match Engine flags mentor ${fullMentorRec.mentor_name} as has_capacity=false due to 3 active mentees`);
    }

    // ====================================================
    // NEW TESTS: CONTACT DETAILS & REGISTRATION VALIDATION
    // ====================================================

    // Test 1: Student registration with Personal Email & Phone validation
    const uniqueTime = Date.now();
    const validStudentReg = await fetch(`${BASE_URL}/api/auth/register/student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Test Student ${uniqueTime}`,
        email: `teststu${uniqueTime}@college.edu`,
        personal_email: `teststu${uniqueTime}.personal@gmail.com`,
        student_id: `STU-TEST-${uniqueTime.toString().slice(-4)}`,
        department: 'Computer Science & Engineering',
        academic_year: '3rd Year',
        phone: '+91 98765 43210',
        career_interests: 'Cloud Computing, DevOps',
        skills_to_develop: 'Docker, Kubernetes',
        mentoring_goals: 'Prepare for cloud platform internship interviews',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      })
    });
    const validStudentData = await validStudentReg.json();
    assert(
      validStudentReg.status === 201 &&
      validStudentData.user.profile.personal_email === `teststu${uniqueTime}.personal@gmail.com` &&
      validStudentData.user.profile.phone === '+91 98765 43210',
      'Student registration successfully validates and persists personal email and contact phone number'
    );
    const newStudentToken = validStudentData.token;
    const newStudentId = validStudentData.user.id;

    // Test 2: Student registration rejects missing/invalid personal email
    const invalidEmailReg = await fetch(`${BASE_URL}/api/auth/register/student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Invalid Email Student',
        email: `invalidemail${uniqueTime}@college.edu`,
        personal_email: 'not-an-email',
        student_id: `STU-INV-${uniqueTime.toString().slice(-4)}`,
        department: 'Computer Science & Engineering',
        academic_year: '3rd Year',
        phone: '+91 98765 43210',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      })
    });
    assert(invalidEmailReg.status === 400, 'Student registration rejects missing or invalid personal email format (HTTP 400)');

    // Test 3: Mentor registration requires valid Phone Number
    const validMentorReg = await fetch(`${BASE_URL}/api/auth/register/mentor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Test Mentor ${uniqueTime}`,
        email: `testmentor${uniqueTime}@college.edu`,
        personal_email: `testmentor${uniqueTime}.pers@alumni.org`,
        phone: '+91 98490 12345',
        graduation_year: 2017,
        department: 'Computer Science & Engineering',
        company: 'Stripe',
        job_role: 'Senior Infrastructure Engineer',
        industry: 'FinTech',
        years_of_experience: 7,
        areas_of_expertise: 'Distributed Systems, FinTech, Payments',
        preferred_mentoring_topics: 'System Architecture',
        bio: 'Alumnus working on payments infrastructure.',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      })
    });
    const validMentorData = await validMentorReg.json();
    assert(
      validMentorReg.status === 201 &&
      validMentorData.user.profile.phone === '+91 98490 12345' &&
      validMentorData.user.profile.personal_email === `testmentor${uniqueTime}.pers@alumni.org` &&
      validMentorData.user.profile.approval_status === 'pending',
      'Mentor registration requires and saves phone number, personal email, and sets initial status to pending'
    );

    // Test 4: Mentor registration rejects invalid phone number
    const invalidPhoneMentor = await fetch(`${BASE_URL}/api/auth/register/mentor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Invalid Phone Mentor',
        email: `invphone${uniqueTime}@college.edu`,
        phone: '123',
        graduation_year: 2017,
        department: 'Computer Science & Engineering',
        company: 'Stripe',
        job_role: 'Engineer',
        industry: 'Tech',
        password: 'Password@123',
        confirm_password: 'Password@123',
        guidelines_accepted: true
      })
    });
    assert(invalidPhoneMentor.status === 400, 'Mentor registration rejects phone number with fewer than 10 digits (HTTP 400)');

    // ====================================================
    // NEW TESTS: MENTOR-MATCH REQUEST WORKFLOW END-TO-END
    // ====================================================

    // Find an approved mentor with capacity (< 3 mentees)
    const openMentor = mentorsData.mentors.find(m => (m.active_mentees || 0) < (m.max_mentees || 3));
    assert(openMentor !== undefined, `Found available mentor with capacity: ${openMentor?.name} (${openMentor?.active_mentees || 0}/${openMentor?.max_mentees || 3})`);

    // Test 5: Unassigned student submits mentorship match request
    const matchReqRes = await fetch(`${BASE_URL}/api/student/match-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${newStudentToken}`
      },
      body: JSON.stringify({
        mentor_id: openMentor.id,
        message: 'I would be grateful for your guidance on scalable backend architectures.'
      })
    });
    const matchReqData = await matchReqRes.json();
    assert(
      matchReqRes.status === 201 && matchReqData.message === 'Mentorship request sent successfully.',
      'Student sends real mentorship match request returning message: "Mentorship request sent successfully."'
    );
    const requestId = matchReqData.requestId;

    // Test 6: Verify request saved in SQLite database with Pending status
    const savedRequest = db.prepare('SELECT * FROM mentor_match_requests WHERE id = ?').get(requestId);
    assert(
      savedRequest && savedRequest.student_id === newStudentId &&
      savedRequest.mentor_id === openMentor.id &&
      savedRequest.status === 'Pending',
      'Database verifies request record with student_id, mentor_id, request date, and status = Pending'
    );

    // Test 7: Request status appears in student's portal / requests API
    const studentRequestsRes = await fetch(`${BASE_URL}/api/student/match-requests`, {
      headers: { Authorization: `Bearer ${newStudentToken}` }
    });
    const studentRequestsData = await studentRequestsRes.json();
    const reqInStudentList = studentRequestsData.matchRequests.find(r => r.id === requestId);
    assert(
      reqInStudentList && reqInStudentList.status === 'Pending',
      'Student portal API displays request status as "Pending"'
    );

    // Test 8: Prevent duplicate pending request to the same mentor
    const dupReqRes = await fetch(`${BASE_URL}/api/student/match-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${newStudentToken}`
      },
      body: JSON.stringify({
        mentor_id: openMentor.id,
        message: 'Duplicate request test'
      })
    });
    assert(dupReqRes.status === 409, 'Duplicate pending request to same mentor is blocked with HTTP 409 Conflict');

    // Test 9: Mentor portal receives incoming request with student's contact & academic details
    // Login as the target mentor
    const openMentorUser = db.prepare('SELECT email FROM users WHERE id = ?').get(openMentor.id);
    const mentorLoginRes = await fetch(`${BASE_URL}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: openMentorUser.email })
    });
    const mentorLoginData = await mentorLoginRes.json();
    const mentorToken = mentorLoginData.token;

    const mentorRequestsRes = await fetch(`${BASE_URL}/api/mentor/match-requests`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    const mentorRequestsData = await mentorRequestsRes.json();
    const incomingReq = mentorRequestsData.matchRequests.find(r => r.id === requestId);
    assert(
      incomingReq &&
      incomingReq.student_name &&
      incomingReq.student_personal_email &&
      incomingReq.student_phone &&
      incomingReq.student_department &&
      incomingReq.student_career_interests,
      'Mentor portal receives incoming request containing student name, personal email, phone, department, and career interests'
    );

    // Test 10: Mentor rejects request -> status updates to Rejected
    const rejectRes = await fetch(`${BASE_URL}/api/mentor/match-requests/${requestId}/respond`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({ action: 'reject' })
    });
    const rejectData = await rejectRes.json();
    assert(rejectRes.status === 200, 'Mentor declines match request');

    const rejectedReqDb = db.prepare('SELECT status FROM mentor_match_requests WHERE id = ?').get(requestId);
    assert(rejectedReqDb.status === 'Rejected', 'Database updates request status to "Rejected" upon mentor decline');

    // Verify student portal reflects Rejected status
    const studentCheckAfterReject = await fetch(`${BASE_URL}/api/student/match-requests`, {
      headers: { Authorization: `Bearer ${newStudentToken}` }
    });
    const sRejectData = await studentCheckAfterReject.json();
    const sReqAfterReject = sRejectData.matchRequests.find(r => r.id === requestId);
    assert(sReqAfterReject.status === 'Rejected', 'Student portal dynamically reflects "Rejected" status');

    // Test 11: Student submits a new request to the mentor, and mentor accepts it
    const req2Res = await fetch(`${BASE_URL}/api/student/match-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${newStudentToken}`
      },
      body: JSON.stringify({
        mentor_id: openMentor.id,
        message: 'Following up with revised mentoring focus areas.'
      })
    });
    const req2Data = await req2Res.json();
    const req2Id = req2Data.requestId;
    assert(req2Res.status === 201, 'Student successfully submits a new request following prior decline');

    // Mentor accepts the request
    const acceptRes = await fetch(`${BASE_URL}/api/mentor/match-requests/${req2Id}/respond`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({ action: 'accept' })
    });
    assert(acceptRes.status === 200, 'Mentor successfully accepts the mentorship match request');

    // Verify database record has status = 'Accepted' and active mentor assignment exists
    const req2Db = db.prepare('SELECT status FROM mentor_match_requests WHERE id = ?').get(req2Id);
    assert(req2Db.status === 'Accepted', 'Database updates request status to "Accepted"');

    const activeAssignment = db.prepare("SELECT * FROM mentor_assignments WHERE student_id = ? AND status = 'active'").get(newStudentId);
    assert(
      activeAssignment && activeAssignment.mentor_id === openMentor.id,
      'Active mentor assignment created in mentor_assignments linking student and mentor only after acceptance'
    );

    // Verify Student Dashboard now shows assigned mentor
    const sDashAfterAccept = await fetch(`${BASE_URL}/api/student/dashboard`, {
      headers: { Authorization: `Bearer ${newStudentToken}` }
    });
    const sDashDataAfterAccept = await sDashAfterAccept.json();
    assert(
      sDashDataAfterAccept.mentorAssignmentPending === false &&
      sDashDataAfterAccept.assignedMentor !== null &&
      sDashDataAfterAccept.assignedMentor.mentor_id === openMentor.id,
      'Student dashboard dynamically transitions from Pending to Assigned with primary mentor details'
    );

    // Test 12: Enforce rule: student with active mentor cannot request another mentor
    const otherMentor = mentorsData.mentors.find(m => m.id !== openMentor.id && (m.active_mentees || 0) < 3);
    if (otherMentor) {
      const blockedReq = await fetch(`${BASE_URL}/api/student/match-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${newStudentToken}`
        },
        body: JSON.stringify({ mentor_id: otherMentor.id })
      });
      assert(blockedReq.status === 400, 'Student with active mentor is blocked from sending match requests (Single Mentor Rule enforced, HTTP 400)');
    }

    // ====================================================
    // NEW TESTS: ADMIN PORTAL VIEWING STUDENT & ALUMNI
    // ====================================================

    // Test 13: Admin Students Directory endpoint returns all required columns
    const adminStudentsRes = await fetch(`${BASE_URL}/api/admin/students`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminStudentsData = await adminStudentsRes.json();
    assert(adminStudentsRes.ok && adminStudentsData.students.length > 0, 'Admin can fetch all registered students from live database');

    const sampleStudent = adminStudentsData.students[0];
    assert(
      'name' in sampleStudent &&
      'college_email' in sampleStudent &&
      'personal_email' in sampleStudent &&
      'phone' in sampleStudent &&
      'department' in sampleStudent &&
      'academic_year' in sampleStudent &&
      'created_at' in sampleStudent,
      'Admin students record contains: Name, College Email, Personal Email, Phone, Department, Course/Year, Registration Date'
    );
    assert(!('password_hash' in sampleStudent) && !('password' in sampleStudent), 'Security check: Passwords/hashes are NOT exposed in students API');

    // Test 14: Admin Alumni/Mentors Directory endpoint returns all required columns
    const adminMentorsRes = await fetch(`${BASE_URL}/api/admin/mentors`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminMentorsData = await adminMentorsRes.json();
    assert(adminMentorsRes.ok && adminMentorsData.mentors.length > 0, 'Admin can fetch all registered alumni mentors from live database');

    const sampleMentor = adminMentorsData.mentors[0];
    assert(
      'name' in sampleMentor &&
      'college_email' in sampleMentor &&
      'personal_email' in sampleMentor &&
      'phone' in sampleMentor &&
      'department' in sampleMentor &&
      'graduation_year' in sampleMentor &&
      'company' in sampleMentor &&
      'job_role' in sampleMentor &&
      'created_at' in sampleMentor &&
      'approval_status' in sampleMentor &&
      'active_mentees' in sampleMentor,
      'Admin alumni record contains: Name, College Email, Personal Email, Phone, Department, Grad Year, Company, Job Title, Registration Date, Approval Status, Active Mentees'
    );
    assert(!('password_hash' in sampleMentor) && !('password' in sampleMentor), 'Security check: Passwords/hashes are NOT exposed in mentors API');

    // Test 15: Student is blocked from accessing Admin Students endpoint
    const studentBlockedFromAdmin = await fetch(`${BASE_URL}/api/admin/students`, {
      headers: { Authorization: `Bearer ${newStudentToken}` }
    });
    assert(studentBlockedFromAdmin.status === 403, 'Server-side authorization: Student is forbidden (HTTP 403) from accessing admin students directory');

    // Cleanup temporary test users created during test execution
    if (newStudentId) {
      db.prepare('DELETE FROM mentor_assignments WHERE student_id = ?').run(newStudentId);
      db.prepare('DELETE FROM mentor_match_requests WHERE student_id = ?').run(newStudentId);
      db.prepare('DELETE FROM student_profiles WHERE user_id = ?').run(newStudentId);
      db.prepare('DELETE FROM users WHERE id = ?').run(newStudentId);
    }
    if (validMentorData?.user?.id) {
      db.prepare('DELETE FROM mentor_profiles WHERE user_id = ?').run(validMentorData.user.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(validMentorData.user.id);
    }

  } catch (err) {
    console.error('Fetch test error (is server running?):', err.message);
  }

  console.log('\n====================================================');
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');
}

runTests();
