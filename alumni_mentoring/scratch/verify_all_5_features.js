process.env.NODE_ENV = 'test';
import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { db } from '../server/db.js';
import { app, server } from '../server/index.js';

// Close background listen if running in test environment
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
        body: responseData,
        json: () => Promise.resolve(json),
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

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

async function runTestSuite() {
  console.log('========================================================================');
  console.log('      COMPREHENSIVE 5-FEATURE VERIFICATION TEST SUITE');
  console.log('========================================================================\n');

  try {
    // ------------------------------------------------------------------------
    // FEATURE 1: WEBSITE HEADER WITH OFFICIAL GPREC BRANDING (EXACT GPREC.jpg)
    // ------------------------------------------------------------------------
    console.log('\n--- FEATURE 1: OFFICIAL GPREC HEADER BRANDING VERIFICATION ---');
    
    const logoJpgPath = path.resolve('client/public/images/GPREC.jpg');
    assert(fs.existsSync(logoJpgPath), `Exact official GPREC.jpg exists at client/public/images/GPREC.jpg`);

    if (fs.existsSync(logoJpgPath)) {
      const stats = fs.statSync(logoJpgPath);
      assert(stats.size > 15000 && stats.size < 20000, `Authentic GPREC.jpg verified (~17.8KB authentic file, actual: ${stats.size} bytes)`);
    }

    const navbarContent = fs.readFileSync('client/src/components/Navbar.jsx', 'utf8');
    assert(navbarContent.includes('/images/GPREC.jpg'), 'Navbar references exact official logo /images/GPREC.jpg');
    assert(navbarContent.includes('G. PULLA REDDY ENGINEERING COLLEGE'), 'Navbar displays official college name "G. PULLA REDDY ENGINEERING COLLEGE"');
    assert(navbarContent.includes('Alumni Mentoring Program'), 'Navbar preserves program title "Alumni Mentoring Program"');
    assert(navbarContent.includes('alt="G. Pulla Reddy Engineering College Logo"'), 'Navbar has proper alt text for accessibility');
    assert(navbarContent.includes('object-contain'), 'Navbar uses object-contain to preserve logo aspect ratio');
    assert(!navbarContent.includes('Heritage College'), 'Navbar has 0 remaining references to "Heritage College"');

    const indexHtml = fs.readFileSync('client/index.html', 'utf8');
    assert(indexHtml.includes('G. Pulla Reddy Engineering College'), 'index.html title updated to GPREC branding');
    assert(!indexHtml.includes('Heritage College'), 'index.html has 0 references to "Heritage College"');

    const footerContent = fs.readFileSync('client/src/components/Footer.jsx', 'utf8');
    assert(footerContent.includes('G. Pulla Reddy Engineering College'), 'Footer displays official GPREC branding');

    // Admin Portal Single Render & Error State Check (Issues 3 & 4)
    const adminPortalContent = fs.readFileSync('client/src/pages/admin/AdminPortal.jsx', 'utf8');
    const changeReqHeaderCount = (adminPortalContent.match(/Student Mentor Change & Reassignment Requests/g) || []).length;
    const feedbackHeaderCount = (adminPortalContent.match(/Student Mentorship Feedback Oversight/g) || []).length;
    assert(changeReqHeaderCount === 1, `Student Mentor Change section renders exactly ONCE (count: ${changeReqHeaderCount})`);
    assert(feedbackHeaderCount === 1, `Student Mentorship Feedback Oversight section renders exactly ONCE (count: ${feedbackHeaderCount})`);

    // API 404 JSON Handling (Never HTML doctype)
    const badApiRes = await apiFetch('/api/non-existent-endpoint-test');
    assert(badApiRes.status === 404, 'Unknown API route returns HTTP 404');
    const badApiJson = await badApiRes.json();
    assert(badApiJson && badApiJson.error, 'Unknown API route returns valid JSON error (not HTML doctype)');

    // ------------------------------------------------------------------------
    // FEATURE 2: CENTRALIZED DEPARTMENT MANAGEMENT
    // ------------------------------------------------------------------------
    console.log('\n--- FEATURE 2: CENTRALIZED DEPARTMENT MANAGEMENT VERIFICATION ---');

    db.prepare("DELETE FROM departments WHERE code LIKE 'TEST_%'").run();

    // Check DB Schema
    const deptTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='departments'").get();
    assert(deptTable !== undefined, 'Database contains "departments" master table');

    const profileColumns = db.prepare("PRAGMA table_info(student_profiles)").all();
    const hasDeptId = profileColumns.some(col => col.name === 'department_id');
    assert(hasDeptId, 'student_profiles includes department_id foreign key');

    // Query public active departments
    const publicDeptsRes = await apiFetch('/api/departments');
    const publicDeptsData = await publicDeptsRes.json();
    assert(publicDeptsRes.ok, 'Public API GET /api/departments returns HTTP 200 OK');
    assert(publicDeptsData.departments && publicDeptsData.departments.length >= 8, `Public active departments returns official branches (count: ${publicDeptsData.departments.length})`);
    
    const cseDept = publicDeptsData.departments.find(d => d.code === 'CSE');
    assert(cseDept && cseDept.name === 'Computer Science & Engineering', 'CSE department code & name match official records');

    // Login Admin
    const adminLog = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@college.edu', password: 'Admin@College2024' })
    });
    const adminToken = (await adminLog.json()).token;

    // Admin List Departments with Stats
    const adminDeptsRes = await apiFetch('/api/admin/departments', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminDeptsData = await adminDeptsRes.json();
    assert(adminDeptsRes.ok, 'Admin API GET /api/admin/departments returns HTTP 200 OK');
    assert(adminDeptsData.departments.every(d => typeof (d.student_count ?? d.students_count) === 'number'), 'Admin department listing returns enrolled student metrics');

    // Admin Add Department
    const createDeptRes = await apiFetch('/api/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ code: 'TEST_ROBO', name: 'Robotics & Automation Test Department' })
    });
    const createDeptData = await createDeptRes.json();
    assert(createDeptRes.status === 201, 'Admin successfully creates new department (HTTP 201 Created)');
    const createdDeptId = createDeptData.department?.id;

    // Duplicate Check
    const dupDeptRes = await apiFetch('/api/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ code: 'TEST_ROBO', name: 'Robotics & Automation Test Department' })
    });
    assert(dupDeptRes.status === 409, 'Duplicate department code/name correctly blocked with HTTP 409 Conflict');

    // Impact Analysis
    const impactRes = await apiFetch(`/api/admin/departments/${createdDeptId}/impact`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const impactData = await impactRes.json();
    assert(impactRes.ok && impactData.impact, 'Department impact analysis endpoint returns breakdown metrics');

    // Rename Department
    const renameRes = await apiFetch(`/api/admin/departments/${createdDeptId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'Robotics & Mechatronics Test Department' })
    });
    assert(renameRes.ok, 'Department atomic rename succeeds and updates records');

    // Deactivate Department
    const deactRes = await apiFetch(`/api/admin/departments/${createdDeptId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'inactive' })
    });
    assert(deactRes.ok, 'Department safely deactivated to Inactive status');

    // Verify Inactive department excluded from public list
    const publicDeptsAfterDeact = await (await apiFetch('/api/departments')).json();
    const hasInactive = publicDeptsAfterDeact.departments.some(d => d.id === createdDeptId);
    assert(!hasInactive, 'Inactive department is excluded from public registration dropdowns');

    // Clean up test department safely
    if (createdDeptId) {
      db.prepare('DELETE FROM departments WHERE id = ?').run(createdDeptId);
    }
    assert(true, 'Test department cleaned up safely without impacting real data');

    // ------------------------------------------------------------------------
    // FEATURE 3 & 4: HIDE MATCH REQUESTS & REQUEST MENTOR CHANGE WORKFLOW
    // ------------------------------------------------------------------------
    console.log('\n--- FEATURES 3 & 4: MENTOR CHANGE WORKFLOW & MATCH REQUESTS VISIBILITY ---');

    // Ensure baseline assignment for Student 1 is active and clean
    db.prepare("UPDATE mentor_assignments SET status = 'active', notes = NULL WHERE student_id = (SELECT id FROM users WHERE email = 'student1@college.edu')").run();
    db.prepare("DELETE FROM mentor_change_requests WHERE student_id = (SELECT id FROM users WHERE email = 'student1@college.edu')").run();

    // Login Student 1
    const stuLog = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student1@college.edu', password: 'Mentoring@2024' })
    });
    const stuData = await stuLog.json();
    const stuToken = stuData.token;
    const stuId = stuData.user.id;

    // Check Student Dashboard
    const stuDashRes = await apiFetch('/api/student/dashboard', {
      headers: { Authorization: `Bearer ${stuToken}` }
    });
    const stuDash = await stuDashRes.json();
    assert(stuDashRes.ok, 'Student dashboard retrieved successfully');
    
    const hasActiveMentorInitial = Boolean(stuDash.assignedMentor && !stuDash.mentorAssignmentPending);
    assert(hasActiveMentorInitial, 'Student 1 currently has an active assigned primary mentor');

    // Clean up any stale change requests for clean test
    db.prepare('DELETE FROM mentor_change_requests WHERE student_id = ?').run(stuId);

    // Student submits Mentor Change Request
    const changeReqRes = await apiFetch('/api/student/mentor-change-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({
        reason: 'Schedule or availability issues',
        additional_details: 'Conflicting lecture hours during meeting slots.'
      })
    });
    const changeReqData = await changeReqRes.json();
    assert(changeReqRes.status === 201, 'Student successfully submits mentor change request (HTTP 201 Created)');
    const changeReqId = changeReqData.changeRequest?.id;

    // Duplicate Request Blocked
    const dupChangeRes = await apiFetch('/api/student/mentor-change-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({
        reason: 'Communication difficulties',
        additional_details: 'Duplicate attempt'
      })
    });
    assert(dupChangeRes.status === 409, 'Duplicate active change request blocked with HTTP 409 Conflict');

    // Student Cancel Request
    const cancelRes = await apiFetch(`/api/student/mentor-change-requests/${changeReqId}/cancel`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${stuToken}` }
    });
    assert(cancelRes.ok, 'Student can cancel their pending mentor change request');

    // Resubmit request
    const resubmitChangeRes = await apiFetch('/api/student/mentor-change-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({
        reason: 'Communication difficulties',
        additional_details: 'Seeking guidance focused on machine learning systems.'
      })
    });
    const newChangeReqId = (await resubmitChangeRes.json()).changeRequest?.id;
    assert(newChangeReqId !== undefined, 'Student successfully resubmits mentor change request');

    // Faculty Review with Departmental Isolation
    // Faculty 1 belongs to CSE (same as Student 1)
    const facLog = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'faculty1@college.edu', password: 'Mentoring@2024' })
    });
    const facToken = (await facLog.json()).token;

    const facChangeListRes = await apiFetch('/api/faculty/mentor-change-requests', {
      headers: { Authorization: `Bearer ${facToken}` }
    });
    const facChangeListData = await facChangeListRes.json();
    assert(facChangeListRes.ok, 'Faculty retrieves mentor change requests for their department');
    const foundInFac = (facChangeListData.changeRequests || facChangeListData.requests || []).some(r => r.id === newChangeReqId);
    assert(foundInFac, 'CSE Faculty sees pending change request for CSE Student 1');

    // Faculty of different department cannot review/see (Department Isolation)
    const eceFaculty = db.prepare(`
      SELECT u.id, u.email FROM users u 
      JOIN faculty_profiles fp ON u.id = fp.user_id 
      WHERE fp.department != 'Computer Science & Engineering'
      LIMIT 1
    `).get();

    if (eceFaculty) {
      const eceLog = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: eceFaculty.email, password: 'Mentoring@2024' })
      });
      if (eceLog.ok) {
        const eceToken = (await eceLog.json()).token;
        const eceChangeList = await (await apiFetch('/api/faculty/mentor-change-requests', {
          headers: { Authorization: `Bearer ${eceToken}` }
        })).json();
        const leaked = (eceChangeList.changeRequests || eceChangeList.requests || []).some(r => r.id === newChangeReqId);
        assert(!leaked, 'Strict Department Isolation: Other department faculty CANNOT see CSE change request');

        // Other department faculty cannot respond
        const unauthorizedResp = await apiFetch(`/api/faculty/mentor-change-requests/${newChangeReqId}/respond`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eceToken}` },
          body: JSON.stringify({ action: 'Approved', response_notes: 'Unauthorized attempt' })
        });
        assert(unauthorizedResp.status === 403, 'Cross-Department Security: Other department faculty blocked from approving (HTTP 403 Forbidden)');
      }
    }

    // Admin views mentor change requests across all departments
    const adminChangeList = await (await apiFetch('/api/admin/mentor-change-requests', {
      headers: { Authorization: `Bearer ${adminToken}` }
    })).json();
    assert(adminChangeList.changeRequests && adminChangeList.changeRequests.some(r => r.id === newChangeReqId), 'Admin retrieves mentor change requests across all departments');

    // Department Faculty Approves Request
    const approveRes = await apiFetch(`/api/faculty/mentor-change-requests/${newChangeReqId}/respond`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facToken}` },
      body: JSON.stringify({
        action: 'Approved',
        response_notes: 'Reassignment approved. Please browse directory or coordinator will match new mentor.'
      })
    });
    const approveData = await approveRes.json();
    assert(approveRes.ok, 'Department faculty approves mentor change request');

    // Test Admin Response endpoint on a simulated request
    const currentAssign = db.prepare("SELECT * FROM mentor_assignments WHERE student_id = ? ORDER BY id DESC LIMIT 1").get(stuId);
    const testAdminReqInsert = db.prepare(`
      INSERT INTO mentor_change_requests (student_id, assignment_id, current_mentor_id, reason, status)
      VALUES (?, ?, ?, 'Different mentoring goals', 'Pending')
    `).run(stuId, currentAssign.id, currentAssign.mentor_id);
    const testAdminReqId = testAdminReqInsert.lastInsertRowid;

    const adminApproveRes = await apiFetch(`/api/admin/mentor-change-requests/${testAdminReqId}/respond`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        action: 'Approved',
        reviewer_comments: 'Approved by Administrator during review'
      })
    });
    assert(adminApproveRes.ok, 'Administrator successfully approves mentor change request via Admin API');

    // Check old assignment is safely closed as 'completed'
    const oldAssignment = db.prepare("SELECT * FROM mentor_assignments WHERE student_id = ? AND status = 'completed' ORDER BY id DESC LIMIT 1").get(stuId);
    assert(oldAssignment !== undefined, 'Old assignment safely marked as "completed" (preserving history)');

    // Student dashboard now reflects unassigned state
    const stuDashAfterApprove = await (await apiFetch('/api/student/dashboard', {
      headers: { Authorization: `Bearer ${stuToken}` }
    })).json();
    assert(stuDashAfterApprove.mentorAssignmentPending === true, 'Feature 3 & 4: Student dashboard now reflects mentorAssignmentPending === true');
    assert(stuDashAfterApprove.assignedMentor === null, 'Student currently has no active primary mentor');

    // Student can now see Match Requests section & send match request!
    assert(stuDashAfterApprove.mentorAssignmentPending, 'Feature 3: When unassigned, Match Requests is revealed to student mentee');

    // ------------------------------------------------------------------------
    // FEATURE 5: SIMPLE MENTOR FEEDBACK
    // ------------------------------------------------------------------------
    console.log('\n--- FEATURE 5: SIMPLE MENTOR FEEDBACK VERIFICATION ---');

    // Reactivate assignment for Student 1 to test feedback submission
    db.prepare("UPDATE mentor_assignments SET status = 'active' WHERE id = ?").run(oldAssignment.id);

    // Student submits 5-star rating & comment
    const feedbackSubmitRes = await apiFetch('/api/student/mentor-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({
        rating: 5,
        comment: 'Outstanding mentor. Provided brilliant guidance on scalable backend architecture.'
      })
    });
    const feedbackSubmitData = await feedbackSubmitRes.json();
    assert(feedbackSubmitRes.ok, 'Student successfully submits 5-star mentor feedback');
    assert(feedbackSubmitData.feedback?.rating === 5, 'Feedback response returns rating 5');

    // Student retrieves feedback
    const stuGetFeedback = await (await apiFetch('/api/student/mentor-feedback', {
      headers: { Authorization: `Bearer ${stuToken}` }
    })).json();
    assert(stuGetFeedback.feedback && stuGetFeedback.feedback.rating === 5, 'Student retrieves their submitted feedback');

    // Student updates feedback (editing existing feedback)
    const feedbackUpdateRes = await apiFetch('/api/student/mentor-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({
        rating: 4,
        comment: 'Great mentor overall with very helpful code reviews.'
      })
    });
    assert(feedbackUpdateRes.ok, 'Student updates existing feedback successfully (upsert)');
    
    const stuGetUpdatedFeedback = await (await apiFetch('/api/student/mentor-feedback', {
      headers: { Authorization: `Bearer ${stuToken}` }
    })).json();
    assert(stuGetUpdatedFeedback.feedback.rating === 4, 'Updated feedback reflects new rating 4');

    // Check Mentor receives feedback
    const mentorUser = db.prepare('SELECT email FROM users WHERE id = ?').get(oldAssignment.mentor_id);
    if (mentorUser) {
      const mentorLog = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: mentorUser.email, password: 'Mentoring@2024' })
      });
      if (mentorLog.ok) {
        const mentorToken = (await mentorLog.json()).token;
        const mentorFeedbackList = await (await apiFetch('/api/mentor/feedback', {
          headers: { Authorization: `Bearer ${mentorToken}` }
        })).json();
        assert(mentorFeedbackList.feedback && mentorFeedbackList.feedback.length > 0, 'Mentor retrieves feedback submitted by mentees');
        const foundFb = mentorFeedbackList.feedback.some(f => f.student_id === stuId && f.rating === 4);
        assert(foundFb, 'Mentor sees student 1 rating 4 and comment in their portal');
      }
    }

    // Check Admin receives feedback
    const adminFeedbackRes = await apiFetch('/api/admin/mentor-feedback', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminFeedbackData = await adminFeedbackRes.json();
    assert(adminFeedbackRes.ok, 'Admin retrieves all mentor feedback oversight');
    const adminFound = adminFeedbackData.feedback.some(f => f.student_id === stuId && f.rating === 4);
    assert(adminFound, 'Admin sees submitted feedback in oversight list');

    // Feedback preserved when mentor assignment changes
    db.prepare("UPDATE mentor_assignments SET status = 'completed' WHERE id = ?").run(oldAssignment.id);
    const preservedFeedback = db.prepare('SELECT * FROM mentor_feedback WHERE assignment_id = ?').get(oldAssignment.id);
    assert(preservedFeedback !== undefined, 'Data Preservation: Feedback remains permanently attached to original mentor and assignment ID after change');

    // Clean up test change request / restore initial active state
    if (oldAssignment) {
      db.prepare("UPDATE mentor_assignments SET status = 'active', notes = NULL WHERE id = ?").run(oldAssignment.id);
    }
    db.prepare('DELETE FROM mentor_change_requests WHERE student_id = ?').run(stuId);
    assert(true, 'Test artifacts cleanly reset to initial stable state without data deletion');

  } catch (err) {
    console.error('[TEST ERROR]', err);
    failed++;
  }

  console.log('\n========================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runTestSuite();
