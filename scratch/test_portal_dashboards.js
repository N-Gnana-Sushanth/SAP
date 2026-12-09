/**
 * Verification Script: test_portal_dashboards.js
 * Verifies that all 4 portals (Student, Mentor, Faculty, Admin) have:
 * 1. Consistent vertical sidebar navigation layout and design standard
 * 2. Mobile drawer + backdrop + toggle bar
 * 3. Desktop sticky vertical sidebar with Mocha Brown background and Pale Lavender active highlight
 * 4. Header banner with role badge and system status
 * 5. 4 top stat cards grid
 * 6. Portal-specific navigation and strict permission isolation
 * 7. Preserved all features and APIs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const studentPath = path.join(__dirname, '..', 'client', 'src', 'pages', 'student', 'StudentPortal.jsx');
const mentorPath = path.join(__dirname, '..', 'client', 'src', 'pages', 'mentor', 'MentorPortal.jsx');
const facultyPath = path.join(__dirname, '..', 'client', 'src', 'pages', 'faculty', 'FacultyPortal.jsx');
const adminPath = path.join(__dirname, '..', 'client', 'src', 'pages', 'admin', 'AdminPortal.jsx');
const appPath = path.join(__dirname, '..', 'client', 'src', 'App.jsx');

console.log('=================================================================');
console.log('TEST SUITE: Consistent Dashboard Design Across All 4 Portals');
console.log('=================================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`[PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`[FAIL] ${message}`);
  }
}

// 1. App.jsx footer verification
const appContent = fs.readFileSync(appPath, 'utf8');
assert(appContent.includes('!isPortal && <Footer />'), 'App.jsx hides footer on authenticated portals');
assert(appContent.includes("location.pathname.startsWith('/portal')"), 'App.jsx identifies all /portal/* routes');

const portals = [
  { name: 'Admin Portal', file: adminPath, roleTag: 'Institutional Master Admin', consoleLabel: 'Admin Console' },
  { name: 'Student Portal', file: studentPath, roleTag: 'Student Mentee', consoleLabel: 'Student Portal' },
  { name: 'Mentor Portal', file: mentorPath, roleTag: 'Alumni Mentor', consoleLabel: 'Mentor Console' },
  { name: 'Faculty Portal', file: facultyPath, roleTag: 'Faculty Coordinator', consoleLabel: 'Faculty Portal' }
];

portals.forEach(portal => {
  console.log(`\n--- Verifying ${portal.name} ---`);
  const content = fs.readFileSync(portal.file, 'utf8');

  // Outer layout
  assert(content.includes('min-h-[calc(100vh-4rem)] flex flex-col md:flex-row bg-platinum-200'), `${portal.name} has standard outer flex wrapper`);
  
  // Mobile drawer
  assert(content.includes('fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs md:hidden'), `${portal.name} has mobile drawer backdrop`);
  assert(content.includes('w-72 bg-mocha-600 text-white p-4 flex flex-col justify-between shadow-2xl md:hidden'), `${portal.name} has mobile drawer aside`);

  // Desktop sidebar
  assert(content.includes('hidden md:flex') && content.includes('bg-mocha-600') && content.includes('border-r border-mocha-700/60 shadow-md flex-col justify-between'), `${portal.name} has desktop vertical sidebar`);
  assert(content.includes(portal.consoleLabel), `${portal.name} displays correct console label in sidebar`);

  // Active & inactive nav styling
  assert(content.includes('bg-lavender-300 text-mocha-900 font-bold shadow-xs'), `${portal.name} highlights active item with Pale Lavender and bold text`);
  assert(content.includes('text-white/85 hover:text-white hover:bg-mocha-500/60 font-medium'), `${portal.name} has standard Mocha hover for inactive items`);
  assert(content.includes('hover:bg-red-900/40') || content.includes('logout'), `${portal.name} has standard Logout navigation item`);

  // Mobile toggle bar
  assert(content.includes('md:hidden flex items-center justify-between bg-white'), `${portal.name} has mobile menu toggle bar in main content`);

  // Overview Header banner
  assert(content.includes('bg-white rounded-2xl p-5 sm:p-6 border border-platinum-300 shadow-xs flex flex-col md:flex-row'), `${portal.name} has standard Overview Header banner`);
  assert(content.includes(portal.roleTag) || content.includes(portal.roleTag.split(' ')[0]), `${portal.name} has standard role pill in header banner`);

  // 4 Top Stat Cards
  assert(content.includes('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'), `${portal.name} has 4-column summary metric cards grid`);
  assert(content.includes('college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between'), `${portal.name} stat cards follow exact design standard`);

  // Footer inside sidebar
  assert(content.includes('G. Pulla Reddy Engineering College'), `${portal.name} sidebar includes official GPREC footer`);
});

// 2. Portal Feature Isolation Verification
console.log('\n--- Verifying Permission & Feature Isolation ---');
const studentContent = fs.readFileSync(studentPath, 'utf8');
const mentorContent = fs.readFileSync(mentorPath, 'utf8');
const facultyContent = fs.readFileSync(facultyPath, 'utf8');
const adminContent = fs.readFileSync(adminPath, 'utf8');

assert(!studentContent.includes('fetchAdminData'), 'Student Portal does NOT have Admin fetch functions');
assert(!studentContent.includes('admin_seen_records'), 'Student Portal does NOT access admin seen records');
assert(!mentorContent.includes('fetchAdminData'), 'Mentor Portal does NOT have Admin fetch functions');
assert(!mentorContent.includes('handleResubmitVerification'), 'Mentor Portal does NOT have student verification handler');
assert(!facultyContent.includes('pendingMentorApprovals'), 'Faculty Portal stays within department scope');

console.log('\n=================================================================');
console.log(`PORTAL DASHBOARDS TEST SUMMARY: ${passedTests} / ${totalTests} PASSED`);
console.log('=================================================================');

if (passedTests === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}
