process.env.NODE_ENV = 'test';
import { app, server } from '../server/index.js';
import {
  db,
  getAllPermissionDefinitions,
  getPermissionDefinitionById,
  getPermissionDefinitionByKey,
  createPermissionDefinition,
  updatePermissionDefinition,
  togglePermissionStatus,
  deletePermissionDefinition,
  getFacultyPermissions,
  hasFacultyPermission,
  setFacultyPermissions
} from '../server/db.js';
import { hashPassword, generateToken } from '../server/auth.js';
import EventEmitter from 'events';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function runTests() {
  console.log('=================================================================');
  console.log('TEST SUITE: + New Permission & Faculty Authorization System');
  console.log('=================================================================\n');

  let passed = 0;
  let total = 0;

  function testAssert(condition, name) {
    total++;
    if (condition) {
      console.log(`[PASS] ${name}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name}`);
    }
  }

  try {
    // 1. Frontend Inspection
    console.log('--- 1. Frontend AdminPortal Inspection ---');
    const adminPortalCode = fs.readFileSync(path.join(__dirname, '..', 'client', 'src', 'pages', 'admin', 'AdminPortal.jsx'), 'utf8');

    testAssert(adminPortalCode.includes('+ New Permission'), 'AdminPortal contains "+ New Permission" button');
    testAssert(adminPortalCode.includes('Create New Faculty Permission'), 'AdminPortal has Create New Faculty Permission modal');
    testAssert(adminPortalCode.includes('handleCreatePermission'), 'AdminPortal implements handleCreatePermission');
    testAssert(adminPortalCode.includes('fetchPermissions'), 'AdminPortal implements fetchPermissions');
    testAssert(adminPortalCode.includes('handleUpdatePermission'), 'AdminPortal implements handleUpdatePermission');
    testAssert(adminPortalCode.includes('handleTogglePermissionStatus'), 'AdminPortal implements handleTogglePermissionStatus');
    testAssert(adminPortalCode.includes('/api/admin/permissions'), 'AdminPortal connects to /api/admin/permissions');
    testAssert(adminPortalCode.includes('Select All') && adminPortalCode.includes('Deselect All'), 'AdminPortal preserves Select All and Deselect All');

    // 2. Predefined 10 Permissions Verification
    console.log('\n--- 2. Preservation of 10 Predefined System Permissions ---');
    const predefinedKeys = [
      'view_department_records',
      'track_verification_status',
      'report_record_errors',
      'approve_student_records',
      'approve_alumni_records',
      'launch_mentoring_rounds',
      'match_students_mentors',
      'manage_department_workflows',
      'view_department_reports',
      'export_department_reports'
    ];

    const allPerms = getAllPermissionDefinitions();
    for (const key of predefinedKeys) {
      const p = allPerms.find(item => item.permission_key === key);
      testAssert(p && p.is_system === 1, `Predefined permission "${key}" exists with is_system = 1`);
    }

    // 3. User Setup for Testing
    console.log('\n--- 3. Testing Setup (Admin & Faculty Accounts) ---');
    const hash = hashPassword('TestPassword123!');

    // Cleanup previous test accounts
    db.prepare("DELETE FROM faculty_permissions WHERE faculty_user_id IN (9102, 9103)").run();
    db.prepare("DELETE FROM faculty_profiles WHERE user_id IN (9102, 9103)").run();
    db.prepare("DELETE FROM permission_definitions WHERE created_by IN (9101) OR permission_key LIKE 'test_custom_%'").run();
    db.prepare("DELETE FROM audit_logs WHERE actor_id IN (9101, 9102, 9103) OR admin_id IN (9101, 9102, 9103)").run();
    db.prepare("DELETE FROM users WHERE id IN (9101, 9102, 9103)").run();

    // Admin Account
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9101, 'admin_perm9101@gprec.ac.in', ?, 'admin', 'Master Admin', 'active')
    `).run(hash);
    const adminToken = generateToken({ id: 9101, email: 'admin_perm9101@gprec.ac.in', role: 'admin', name: 'Master Admin' });

    // Faculty A (CSE)
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9102, 'fac_a9102@gprec.ac.in', ?, 'faculty', 'Faculty Coordinator A', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO faculty_profiles (user_id, employee_id, department, designation)
      VALUES (9102, 'FAC_A_9102', 'Computer Science & Engineering', 'Assistant Professor')
    `).run();
    const facultyAToken = generateToken({ id: 9102, email: 'fac_a9102@gprec.ac.in', role: 'faculty', name: 'Faculty Coordinator A', department: 'Computer Science & Engineering' });

    // Faculty B (CSE)
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, name, status)
      VALUES (9103, 'fac_b9103@gprec.ac.in', ?, 'faculty', 'Faculty Coordinator B', 'active')
    `).run(hash);
    db.prepare(`
      INSERT INTO faculty_profiles (user_id, employee_id, department, designation)
      VALUES (9103, 'FAC_B_9103', 'Computer Science & Engineering', 'Associate Professor')
    `).run();
    const facultyBToken = generateToken({ id: 9103, email: 'fac_b9103@gprec.ac.in', role: 'faculty', name: 'Faculty Coordinator B', department: 'Computer Science & Engineering' });

    // 4. API Endpoint: GET /api/admin/permissions
    console.log('\n--- 4. GET /api/admin/permissions API Testing ---');
    const getPermsRes = await createMockReqRes('GET', '/api/admin/permissions', { Authorization: `Bearer ${adminToken}` });
    testAssert(getPermsRes.ok, 'GET /api/admin/permissions returns HTTP 200');
    testAssert(Array.isArray(getPermsRes.data.permissions) && getPermsRes.data.permissions.length >= 10, 'Returns array containing at least 10 permissions');

    // 5. Validation on Creation
    console.log('\n--- 5. Permission Creation Validation ---');
    // Missing Name
    const missingNameRes = await createMockReqRes('POST', '/api/admin/permissions', { Authorization: `Bearer ${adminToken}` }, {
      name: '   ',
      description: 'Test description',
      associated_action: 'none'
    });
    testAssert(missingNameRes.status === 400 && missingNameRes.data.error.includes('Permission Name is required'), 'Rejects empty permission name with 400');

    // Missing Description
    const missingDescRes = await createMockReqRes('POST', '/api/admin/permissions', { Authorization: `Bearer ${adminToken}` }, {
      name: 'Test Custom Perm 1',
      description: '   ',
      associated_action: 'none'
    });
    testAssert(missingDescRes.status === 400 && missingDescRes.data.error.includes('Permission Description is required'), 'Rejects empty permission description with 400');

    // 6. Successful Permission Creation
    console.log('\n--- 6. Successful Creation of New Permission ---');
    const createRes = await createMockReqRes('POST', '/api/admin/permissions', { Authorization: `Bearer ${adminToken}` }, {
      name: '  Test Custom Student Verification  ',
      description: 'Allows verified fast-track verification of research students.',
      associated_action: 'approve_student_records'
    });
    testAssert(createRes.status === 201 && createRes.data.permission, 'POST /api/admin/permissions creates custom permission with HTTP 201');
    const createdPerm = createRes.data.permission;
    testAssert(createdPerm.name === 'Test Custom Student Verification', 'Name is properly trimmed');
    testAssert(createdPerm.is_system === 0, 'Custom permission has is_system = 0');
    testAssert(createdPerm.is_active === 1, 'Custom permission has is_active = 1');
    testAssert(createdPerm.associated_action === 'approve_student_records', 'Associated action is correctly stored');
    testAssert(createdPerm.created_by === 9101, 'Created by Admin ID is tracked');

    // 7. Duplicate Prevention
    console.log('\n--- 7. Duplicate Prevention ---');
    const duplicateRes = await createMockReqRes('POST', '/api/admin/permissions', { Authorization: `Bearer ${adminToken}` }, {
      name: 'test custom student verification',
      description: 'Duplicate attempt with different casing.',
      associated_action: 'none'
    });
    testAssert(duplicateRes.status === 400 && duplicateRes.data.error.includes('already exists'), 'Rejects duplicate permission name (case-insensitive)');

    // 8. Individual Faculty Assignment (Grant & Revoke)
    console.log('\n--- 8. Individual Faculty Permission Assignment ---');
    // Assign created permission ONLY to Faculty A
    const assignResA = await createMockReqRes('PUT', `/api/admin/faculty/9102/permissions`, { Authorization: `Bearer ${adminToken}` }, {
      permissions: ['view_department_records', createdPerm.permission_key]
    });
    testAssert(assignResA.ok, 'Admin assigns custom permission to Faculty A');

    // Check Faculty A's permissions
    const facultyAPerms = getFacultyPermissions(9102);
    testAssert(facultyAPerms.includes(createdPerm.permission_key), 'Faculty A has custom permission granted');

    // Check Faculty B's permissions (Must NOT have it!)
    const facultyBPerms = getFacultyPermissions(9103);
    testAssert(!facultyBPerms.includes(createdPerm.permission_key), 'Faculty B does NOT automatically receive permission (Strict isolation verified!)');

    // 9. Backend Authorization Enforcement
    console.log('\n--- 9. Backend Authorization Enforcement ---');
    // Faculty A has createdPerm whose associated_action = 'approve_student_records'.
    // Test hasFacultyPermission for 'approve_student_records':
    const canFacultyAVerify = hasFacultyPermission(9102, 'approve_student_records');
    testAssert(canFacultyAVerify === true, 'Faculty A is authorized for approve_student_records via custom permission association');

    // Faculty B does NOT have approve_student_records or createdPerm
    const canFacultyBVerify = hasFacultyPermission(9103, 'approve_student_records');
    testAssert(canFacultyBVerify === false, 'Faculty B is NOT authorized for approve_student_records');

    // Test Protected API endpoint: /api/faculty/verify-student requires approve_student_records
    const unauthResB = await createMockReqRes('POST', '/api/faculty/verify-student', { Authorization: `Bearer ${facultyBToken}` }, {
      studentId: 9999,
      decision: 'Verified'
    });
    testAssert(unauthResB.status === 403, `Unauthorized Faculty B request rejected with HTTP 403 (actual: ${unauthResB.status})`);

    // 10. Deactivation Effect on Authorization
    console.log('\n--- 10. Deactivation Effect on Authorization ---');
    // Admin toggles custom permission status to Deactivated
    const toggleRes = await createMockReqRes('PUT', `/api/admin/permissions/${createdPerm.id}/toggle-status`, { Authorization: `Bearer ${adminToken}` });
    testAssert(toggleRes.ok && toggleRes.data.permission.is_active === 0, 'Admin deactivates custom permission');

    // Once deactivated, hasFacultyPermission MUST return false even though assigned!
    const canFacultyAVerifyAfterDeactivate = hasFacultyPermission(9102, 'approve_student_records');
    testAssert(canFacultyAVerifyAfterDeactivate === false, 'Deactivated permission IMMEDIATELY ceases granting access to Faculty A');

    // Direct key check must also return false when deactivated
    const canFacultyADirect = hasFacultyPermission(9102, createdPerm.permission_key);
    testAssert(canFacultyADirect === false, 'Direct permission check returns false when permission is deactivated');

    // Re-activate custom permission
    const reactivateRes = await createMockReqRes('PUT', `/api/admin/permissions/${createdPerm.id}/toggle-status`, { Authorization: `Bearer ${adminToken}` });
    testAssert(reactivateRes.ok && reactivateRes.data.permission.is_active === 1, 'Admin reactivates custom permission');
    testAssert(hasFacultyPermission(9102, 'approve_student_records') === true, 'Active status restores permission access');

    // 11. Edit & Safe Rename Custom Permissions
    console.log('\n--- 11. Edit and Safe Rename Custom Permissions ---');
    const updateRes = await createMockReqRes('PUT', `/api/admin/permissions/${createdPerm.id}`, { Authorization: `Bearer ${adminToken}` }, {
      name: 'Test Custom Fast-Track Approver',
      description: 'Updated comprehensive description for fast-track approvals.',
      associated_action: 'approve_student_records',
      is_active: 1
    });
    testAssert(updateRes.ok && updateRes.data.permission.name === 'Test Custom Fast-Track Approver', 'Custom permission renamed successfully');

    // 12. Protection of Original 10 Predefined System Permissions
    console.log('\n--- 12. Protection of Original 10 Predefined System Permissions ---');
    const systemPerm = allPerms.find(p => p.permission_key === 'approve_student_records');
    
    // Attempt to rename system permission
    const renameSysRes = await createMockReqRes('PUT', `/api/admin/permissions/${systemPerm.id}`, { Authorization: `Bearer ${adminToken}` }, {
      name: 'Hacked Predefined Name',
      description: 'Malicious modification'
    });
    testAssert(renameSysRes.status === 400 && renameSysRes.data.error.includes('Original predefined system permissions cannot be renamed'), 'Blocks renaming of predefined system permission');

    // Attempt to deactivate system permission
    const deactSysRes = await createMockReqRes('PUT', `/api/admin/permissions/${systemPerm.id}/toggle-status`, { Authorization: `Bearer ${adminToken}` });
    testAssert(deactSysRes.status === 400 && deactSysRes.data.error.includes('Predefined system permissions cannot be deactivated'), 'Blocks deactivating predefined system permission');

    // 13. Revoking Permissions
    console.log('\n--- 13. Revoking Permissions from Faculty ---');
    const revokeResA = await createMockReqRes('PUT', `/api/admin/faculty/9102/permissions`, { Authorization: `Bearer ${adminToken}` }, {
      permissions: ['view_department_records']
    });
    testAssert(revokeResA.ok, 'Admin revokes custom permission from Faculty A');
    const facultyAPermsRevoked = getFacultyPermissions(9102);
    testAssert(!facultyAPermsRevoked.includes(createdPerm.permission_key), 'Custom permission successfully revoked');

    // 14. Faculty Cannot Modify Their Own Permissions
    console.log('\n--- 14. Faculty Cannot Modify Permissions ---');
    const facultyTryCreate = await createMockReqRes('POST', '/api/admin/permissions', { Authorization: `Bearer ${facultyAToken}` }, {
      name: 'Faculty Self Granted',
      description: 'Illicit'
    });
    testAssert(facultyTryCreate.status === 403, 'Faculty rejected with HTTP 403 when trying to access admin permission endpoints');

    // Cleanup test data
    console.log('\n--- Clean up test data ---');
    db.prepare("DELETE FROM faculty_permissions WHERE faculty_user_id IN (9102, 9103)").run();
    db.prepare("DELETE FROM faculty_profiles WHERE user_id IN (9102, 9103)").run();
    db.prepare("DELETE FROM permission_definitions WHERE id = ?").run(createdPerm.id);
    db.prepare("DELETE FROM audit_logs WHERE actor_id IN (9101, 9102, 9103) OR admin_id IN (9101, 9102, 9103)").run();
    db.prepare("DELETE FROM users WHERE id IN (9101, 9102, 9103)").run();

  } catch (err) {
    console.error('Test execution error:', err);
    testAssert(false, `Unexpected error: ${err.message}`);
  }

  console.log('\n=================================================================');
  console.log(`TEST SUMMARY: ${passed}/${total} tests passed (${Math.round(passed/total*100)}%)`);
  console.log('=================================================================');

  if (passed === total) {
    console.log('ALL FACULTY PERMISSION TESTS PASSED SUCCESSFULLY!');
    process.exit(0);
  } else {
    console.error('SOME TESTS FAILED.');
    process.exit(1);
  }
}

runTests();
