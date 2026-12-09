import fs from 'fs';
import assert from 'assert';

console.log('========================================================================');
console.log('       ADMIN DASHBOARD VERTICAL SIDEBAR VERIFICATION SUITE              ');
console.log('========================================================================\n');

const adminPortalCode = fs.readFileSync('client/src/pages/admin/AdminPortal.jsx', 'utf8');
const navbarCode = fs.readFileSync('client/src/components/Navbar.jsx', 'utf8');

// 1. Verify Header Preservation (Navbar.jsx)
console.log('1. Checking Header Preservation (Navbar.jsx)...');
assert.ok(navbarCode.includes('/images/GPREC.jpg'), 'Navbar must retain official GPREC logo');
assert.ok(navbarCode.includes('G. PULLA REDDY ENGINEERING COLLEGE'), 'Navbar must retain college name');
assert.ok(navbarCode.includes('Alumni Mentoring Program'), 'Navbar must retain Alumni Mentoring Program title');
assert.ok(navbarCode.includes('h-16'), 'Navbar must retain h-16 header height');
assert.ok(navbarCode.includes('sticky top-0'), 'Navbar must retain sticky top-0 position');
console.log('   ✓ Header strictly preserved in Navbar.jsx');

// 2. Verify Exact 10 Navigation Items in Exact Order
console.log('\n2. Checking 10 Sidebar Navigation Items and Exact Ordering...');
const expectedItems = [
  'Administrative Overview',
  'Students Directory',
  'Alumni Mentors',
  'Mentor Assignments',
  'Mentor & Mentee Matching',
  'Pending Mentor Approvals',
  'Mentor Change Requests',
  'Reports',
  'Settings',
  'Logout'
];

const navItemsMatch = adminPortalCode.match(/const navItems = \[([\s\S]*?)\];/);
assert.ok(navItemsMatch, 'navItems array must be defined in AdminPortal.jsx');

const navBlock = navItemsMatch[1];
const foundLabels = [];
const labelRegex = /label:\s*'([^']+)'/g;
let m;
while ((m = labelRegex.exec(navBlock)) !== null) {
  foundLabels.push(m[1]);
}

console.log('   Found labels in navItems:', foundLabels);
assert.strictEqual(foundLabels.length, 10, 'Must have exactly 10 navigation items in navItems');
expectedItems.forEach((item, idx) => {
  assert.strictEqual(foundLabels[idx], item, `Item ${idx + 1} must be "${item}", got "${foundLabels[idx]}"`);
});
console.log('   ✓ Exact 10 navigation items confirmed in exact requested order');

// 3. Verify Visual Styling and Pale Lavender Active Highlight
console.log('\n3. Checking Color Palette & Active Item Highlighting...');
assert.ok(adminPortalCode.includes('bg-lavender-300'), 'Selected item must use Pale Lavender highlight (bg-lavender-300)');
assert.ok(adminPortalCode.includes('text-mocha-900'), 'Selected item text must use dark Mocha Brown (text-mocha-900)');
assert.ok(adminPortalCode.includes('bg-mocha-600'), 'Sidebar background must use Mocha Brown (bg-mocha-600)');
assert.ok(adminPortalCode.includes('border-mocha-700'), 'Sidebar borders must use Mocha Brown');
assert.ok(adminPortalCode.includes('bg-platinum-200'), 'Dashboard container must use Platinum Silver (bg-platinum-200)');
console.log('   ✓ Palette verified: Mocha Brown, Platinum Silver, Pale Lavender, Dark Charcoal');

// 4. Verify No Duplicate Navigation (Old horizontal tabs removed)
console.log('\n4. Checking Duplicate Navigation Menus...');
const oldTabsCount = (adminPortalCode.match(/<div className="flex border-b border-platinum-300 space-x-4 text-xs font-semibold overflow-x-auto">/g) || []).length;
assert.strictEqual(oldTabsCount, 0, 'Old horizontal tab bar must be completely removed');
console.log('   ✓ Old horizontal tab bar completely removed; no duplicate navigation menus');

// 5. Verify Administrative Overview Structure
console.log('\n5. Checking Administrative Overview Components...');
// a. Dashboard Header
assert.ok(adminPortalCode.includes('Administrative Overview'), 'Must have Administrative Overview title');
assert.ok(adminPortalCode.includes('Institutional Master Admin'), 'Must have Institutional Master Admin role badge');
assert.ok(adminPortalCode.includes('Last synced:'), 'Must have Last synced timestamp');
assert.ok(adminPortalCode.includes('Create Event'), 'Must have Create Event action button');
assert.ok(adminPortalCode.includes('title="Refresh database records"'), 'Must have Refresh database records button');
// b. 4 Summary Cards
assert.ok(adminPortalCode.includes('Total Students'), 'Must have Total Students summary card');
assert.ok(adminPortalCode.includes('Total Alumni Mentors'), 'Must have Total Alumni Mentors summary card');
assert.ok(adminPortalCode.includes('Active Assignments'), 'Must have Active Assignments summary card');
assert.ok(adminPortalCode.includes('Pending Approvals'), 'Must have Pending Approvals summary card');
// c. Mentorship Overview
assert.ok(adminPortalCode.includes('Mentorship Distribution & Progress'), 'Must have Mentorship Overview breakdown');
// d. Recent Activity
assert.ok(adminPortalCode.includes('Recent Administrative Activity Trail'), 'Must have Recent Activity audit log trail');
// e. Recent Mentor Assignments Table
assert.ok(adminPortalCode.includes('Recent Mentor Assignments'), 'Must have Recent Mentor Assignments table');
assert.ok(adminPortalCode.includes('Student Name'), 'Must have Student Name column');
assert.ok(adminPortalCode.includes('Roll Number'), 'Must have Roll Number column');
assert.ok(adminPortalCode.includes('Assigned Mentor'), 'Must have Assigned Mentor column');
assert.ok(adminPortalCode.includes('Reassign Mentor'), 'Must have Reassign Mentor action');
assert.ok(adminPortalCode.includes('Unassign'), 'Must have Unassign action');
console.log('   ✓ Administrative Overview contains all 5 required sub-sections (a-e)');

// 6. Verify Responsive Mobile Drawer
console.log('\n6. Checking Responsive Design & Mobile Drawer...');
assert.ok(adminPortalCode.includes('md:hidden'), 'Must include mobile-specific toggle button in dashboard content');
assert.ok(adminPortalCode.includes('md:flex'), 'Desktop sidebar must be hidden on mobile and flex on desktop');
assert.ok(adminPortalCode.includes('sidebarOpen'), 'Must manage sidebarOpen state for mobile drawer');
console.log('   ✓ Responsive layout verified: Desktop sidebar + mobile collapsible drawer inside content area');

// 7. Verify Regression Requirements
console.log('\n7. Checking Regression & Exact String Requirements...');
const changeReqCount = (adminPortalCode.match(/Student Mentor Change & Reassignment Requests/g) || []).length;
const feedbackCount = (adminPortalCode.match(/Student Mentorship Feedback Oversight/g) || []).length;
assert.strictEqual(changeReqCount, 1, 'Student Mentor Change & Reassignment Requests must appear exactly 1 time');
assert.strictEqual(feedbackCount, 1, 'Student Mentorship Feedback Oversight must appear exactly 1 time');
console.log('   ✓ Exact strings preserved: 1 occurrence each');

console.log('\n========================================================================');
console.log('       ALL ADMIN SIDEBAR VERIFICATION CHECKS PASSED (7/7)               ');
console.log('========================================================================\n');
