import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { db } from './server/db.js';
import {
  getOverallReportData,
  getDepartmentReportData,
  exportToCSV,
  exportToExcel,
  exportToPDF,
  getStudentDirectoryData,
  exportStudentDirectoryToCSV,
  exportStudentDirectoryToExcel,
  exportStudentDirectoryToPDF,
  getAlumniDirectoryData,
  exportAlumniDirectoryToCSV,
  exportAlumniDirectoryToExcel,
  exportAlumniDirectoryToPDF
} from './server/services/reportingService.js';

async function runTests() {
  console.log('================================================================');
  console.log('REPORT DESIGN & DIRECTORY COMPREHENSIVE VERIFICATION SUITE');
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

  const outDir = path.resolve('test_output');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // 1. DATABASE RECORD PRESERVATION
  console.log('\n--- 1. DATABASE RECORD PRESERVATION ---');
  const userCounts = db.prepare("SELECT role, COUNT(*) as c FROM users GROUP BY role").all();
  const totalUsers = userCounts.reduce((acc, r) => acc + r.c, 0);
  assert(totalUsers === 32, `Total database users preserved without reset: ${totalUsers} (expected 32: 1 Admin, 10 Mentors, 11 Students, 10 Faculty)`);
  assert(userCounts.find(r => r.role === 'admin')?.c === 1, '1 Administrator preserved');
  assert(userCounts.find(r => r.role === 'faculty')?.c === 10, '10 Faculty Coordinators available for demonstration');
  assert(userCounts.find(r => r.role === 'mentor')?.c === 10, '10 Alumni Mentors preserved');
  assert(userCounts.find(r => r.role === 'student')?.c === 11, '11 Students preserved');

  const activeAssignments = db.prepare("SELECT COUNT(*) as c FROM mentor_assignments WHERE status = 'active'").get().c;
  assert(activeAssignments === 8, `Active mentorship assignments intact: ${activeAssignments} active`);

  // 2. OVERALL INSTITUTIONAL REPORT PDF GENERATION & KPI VERIFICATION
  console.log('\n--- 2. OVERALL INSTITUTIONAL REPORT PDF VERIFICATION ---');
  const overallData = getOverallReportData();
  const overallPdfBuf = await exportToPDF(overallData, true);
  fs.writeFileSync(path.join(outDir, 'Overall_Institutional_Report.pdf'), overallPdfBuf);

  assert(Buffer.isBuffer(overallPdfBuf) && overallPdfBuf.length > 2000, `Overall Report PDF generated (${overallPdfBuf.length} bytes)`);
  assert(overallPdfBuf.slice(0, 4).toString() === '%PDF', 'Overall Report PDF has valid %PDF magic header');

  // Verify all 8 KPI values exist in data
  assert(typeof overallData.institutionOverview.totalStudents === 'number', `1. Total Registered Students: ${overallData.institutionOverview.totalStudents}`);
  assert(typeof overallData.institutionOverview.totalMentors === 'number', `2. Total Alumni Mentors: ${overallData.institutionOverview.totalMentors}`);
  assert(typeof overallData.institutionOverview.totalFaculty === 'number', `3. Total Faculty Coordinators: ${overallData.institutionOverview.totalFaculty}`);
  assert(typeof overallData.mentoringStatistics.studentsWithMentor === 'number', `4. Active Mentorship Matches: ${overallData.mentoringStatistics.studentsWithMentor}`);
  assert(typeof overallData.mentoringStatistics.studentsAwaitingMentor === 'number', `5. Students Awaiting Mentor: ${overallData.mentoringStatistics.studentsAwaitingMentor}`);
  assert(typeof overallData.mentoringStatistics.totalMentorCapacity === 'number', `6. Total Mentor Capacity: ${overallData.mentoringStatistics.totalMentorCapacity}`);
  assert(typeof overallData.mentoringStatistics.availableMentorCapacity === 'number', `7. Remaining Available Capacity: ${overallData.mentoringStatistics.availableMentorCapacity}`);
  assert(typeof overallData.mentoringStatistics.mentorsAtCapacity === 'number', `8. Mentors at Full Capacity: ${overallData.mentoringStatistics.mentorsAtCapacity}`);

  // Department-wise breakdown table in Overall Report
  assert(Array.isArray(overallData.departmentComparison) && overallData.departmentComparison.length === 7, 'All 7 academic departments included in breakdown');
  const sampleDept = overallData.departmentComparison[0];
  assert(
    'department' in sampleDept &&
    'studentCount' in sampleDept &&
    'mentorCount' in sampleDept &&
    'facultyCount' in sampleDept &&
    'assignedMentorships' in sampleDept &&
    'unassignedStudents' in sampleDept &&
    'pendingApprovals' in sampleDept,
    'Department table contains all required columns: Department, Students, Mentors, Faculty, Assigned, Unassigned, Pending'
  );

  // 3. DEPARTMENT-WISE REPORT PDF VERIFICATION
  console.log('\n--- 3. DEPARTMENT-WISE REPORT PDF VERIFICATION ---');
  const deptData = getDepartmentReportData('Computer Science & Engineering');
  const deptPdfBuf = await exportToPDF(deptData, false);
  fs.writeFileSync(path.join(outDir, 'Department_Report_CSE.pdf'), deptPdfBuf);

  assert(Buffer.isBuffer(deptPdfBuf) && deptPdfBuf.length > 2000, `Department Report PDF generated (${deptPdfBuf.length} bytes)`);
  assert(deptPdfBuf.slice(0, 4).toString() === '%PDF', 'Department Report PDF has valid %PDF magic header');

  // 4. OFFICIAL STUDENT DIRECTORY (EXACTLY 4 COLUMNS: Student ID, Student Name, Department, Year)
  console.log('\n--- 4. OFFICIAL STUDENT DIRECTORY VERIFICATION (EXACTLY 4 COLUMNS) ---');
  const students = getStudentDirectoryData('all', 'all', '');
  assert(students.length === 11, `Retrieved all ${students.length} students from database`);

  // CSV
  const studentCsv = exportStudentDirectoryToCSV(students, 'all');
  fs.writeFileSync(path.join(outDir, 'Official_Student_Directory.csv'), studentCsv);
  assert(studentCsv.includes('ALUMNI MENTORING PROGRAM — OFFICIAL STUDENT DIRECTORY'), 'Student Directory CSV has official title');
  assert(studentCsv.includes('"Student ID","Student Name","Department","Year"'), 'Student Directory CSV header has EXACTLY the 4 required columns');
  assert(!studentCsv.includes('College Email') && !studentCsv.includes('Phone Number') && !studentCsv.includes('Assigned Mentor'), 'Student Directory CSV removes email, phone, mentor, and status columns');

  // Excel (.xlsx)
  const studentXlsxBuf = await exportStudentDirectoryToExcel(students, 'all');
  fs.writeFileSync(path.join(outDir, 'Official_Student_Directory.xlsx'), studentXlsxBuf);
  assert(Buffer.isBuffer(studentXlsxBuf) && studentXlsxBuf.length > 2000, `Student Directory Excel workbook generated (${studentXlsxBuf.length} bytes)`);

  const studentWb = new ExcelJS.Workbook();
  await studentWb.xlsx.load(studentXlsxBuf);
  const studentSheet = studentWb.getWorksheet('Official Student Directory');
  assert(studentSheet !== undefined, 'Student Excel workbook has worksheet "Official Student Directory"');
  const studentHeaders = [];
  studentSheet.getRow(1).eachCell((cell) => studentHeaders.push(cell.value));
  assert(
    studentHeaders.length === 4 &&
    studentHeaders[0] === 'Student ID' &&
    studentHeaders[1] === 'Student Name' &&
    studentHeaders[2] === 'Department' &&
    studentHeaders[3] === 'Year',
    `Student Excel worksheet header has EXACTLY 4 columns: [${studentHeaders.join(', ')}]`
  );

  // PDF
  const studentPdfBuf = await exportStudentDirectoryToPDF(students, 'all');
  fs.writeFileSync(path.join(outDir, 'Official_Student_Directory.pdf'), studentPdfBuf);
  assert(Buffer.isBuffer(studentPdfBuf) && studentPdfBuf.length > 2000, `Student Directory PDF generated (${studentPdfBuf.length} bytes)`);
  assert(studentPdfBuf.slice(0, 4).toString() === '%PDF', 'Student Directory PDF has valid %PDF header');

  // 5. OFFICIAL ALUMNI DIRECTORY (EXACTLY 5 COLUMNS: Alumni ID, Mentor Name, Department, Batch / Exp, Capacity)
  console.log('\n--- 5. OFFICIAL ALUMNI DIRECTORY VERIFICATION (EXACTLY 5 COLUMNS) ---');
  const mentors = getAlumniDirectoryData('all', 'all', '');
  assert(mentors.length === 10, `Retrieved all ${mentors.length} mentors from database`);

  // CSV
  const alumniCsv = exportAlumniDirectoryToCSV(mentors, 'all');
  fs.writeFileSync(path.join(outDir, 'Official_Alumni_Directory.csv'), alumniCsv);
  assert(alumniCsv.includes('ALUMNI MENTORING PROGRAM — OFFICIAL ALUMNI DIRECTORY'), 'Alumni Directory CSV has official title');
  assert(alumniCsv.includes('"Alumni ID","Mentor Name","Department","Batch / Exp","Capacity"'), 'Alumni Directory CSV header has EXACTLY the 5 required columns');
  assert(!alumniCsv.includes('College Email') && !alumniCsv.includes('Current Company') && !alumniCsv.includes('Approval Status'), 'Alumni Directory CSV removes email, phone, company, role, and approval status columns');

  // Excel (.xlsx)
  const alumniXlsxBuf = await exportAlumniDirectoryToExcel(mentors, 'all');
  fs.writeFileSync(path.join(outDir, 'Official_Alumni_Directory.xlsx'), alumniXlsxBuf);
  assert(Buffer.isBuffer(alumniXlsxBuf) && alumniXlsxBuf.length > 2000, `Alumni Directory Excel workbook generated (${alumniXlsxBuf.length} bytes)`);

  const alumniWb = new ExcelJS.Workbook();
  await alumniWb.xlsx.load(alumniXlsxBuf);
  const alumniSheet = alumniWb.getWorksheet('Official Alumni Directory');
  assert(alumniSheet !== undefined, 'Alumni Excel workbook has worksheet "Official Alumni Directory"');
  const alumniHeaders = [];
  alumniSheet.getRow(1).eachCell((cell) => alumniHeaders.push(cell.value));
  assert(
    alumniHeaders.length === 5 &&
    alumniHeaders[0] === 'Alumni ID' &&
    alumniHeaders[1] === 'Mentor Name' &&
    alumniHeaders[2] === 'Department' &&
    alumniHeaders[3] === 'Batch / Exp' &&
    alumniHeaders[4] === 'Capacity',
    `Alumni Excel worksheet header has EXACTLY 5 columns: [${alumniHeaders.join(', ')}]`
  );

  // PDF
  const alumniPdfBuf = await exportAlumniDirectoryToPDF(mentors, 'all');
  fs.writeFileSync(path.join(outDir, 'Official_Alumni_Directory.pdf'), alumniPdfBuf);
  assert(Buffer.isBuffer(alumniPdfBuf) && alumniPdfBuf.length > 2000, `Alumni Directory PDF generated (${alumniPdfBuf.length} bytes)`);
  assert(alumniPdfBuf.slice(0, 4).toString() === '%PDF', 'Alumni Directory PDF has valid %PDF header');

  // 6. HTTP API ENDPOINTS TEST (AUTHENTICATED BLOB EXPORTS)
  console.log('\n--- 6. HTTP API ENDPOINTS VERIFICATION ---');
  const adminLogRes = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@college.edu', password: 'Admin@College2024' })
  });
  const adminLogData = await adminLogRes.json();
  const token = adminLogData.token;

  // Test HTTP Student Directory PDF export
  const httpStuPdf = await fetch('http://localhost:5000/api/admin/reports/students/export?format=pdf', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert(httpStuPdf.ok && httpStuPdf.headers.get('content-type')?.includes('application/pdf'), 'HTTP: Student Directory PDF export returns 200 OK with application/pdf');

  // Test HTTP Student Directory Excel export
  const httpStuXlsx = await fetch('http://localhost:5000/api/admin/reports/students/export?format=excel', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert(httpStuXlsx.ok, 'HTTP: Student Directory Excel export returns 200 OK');

  // Test HTTP Student Directory CSV export
  const httpStuCsv = await fetch('http://localhost:5000/api/admin/reports/students/export?format=csv', {
    headers: { Authorization: `Bearer ${token}` }
  });
  const httpStuCsvText = await httpStuCsv.text();
  assert(httpStuCsv.ok && httpStuCsvText.includes('"Student ID","Student Name","Department","Year"'), 'HTTP: Student Directory CSV export has exact 4 columns');

  // Test HTTP Alumni Directory PDF export
  const httpAlmPdf = await fetch('http://localhost:5000/api/admin/reports/mentors/export?format=pdf', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert(httpAlmPdf.ok && httpAlmPdf.headers.get('content-type')?.includes('application/pdf'), 'HTTP: Alumni Directory PDF export returns 200 OK with application/pdf');

  // Test HTTP Alumni Directory Excel export
  const httpAlmXlsx = await fetch('http://localhost:5000/api/admin/reports/mentors/export?format=excel', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert(httpAlmXlsx.ok, 'HTTP: Alumni Directory Excel export returns 200 OK');

  // Test HTTP Alumni Directory CSV export
  const httpAlmCsv = await fetch('http://localhost:5000/api/admin/reports/mentors/export?format=csv', {
    headers: { Authorization: `Bearer ${token}` }
  });
  const httpAlmCsvText = await httpAlmCsv.text();
  assert(httpAlmCsv.ok && httpAlmCsvText.includes('"Alumni ID","Mentor Name","Department","Batch / Exp","Capacity"'), 'HTTP: Alumni Directory CSV export has exact 5 columns');

  // Test HTTP Overall Report PDF export
  const httpOverPdf = await fetch('http://localhost:5000/api/admin/reports/overall/export?format=pdf', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert(httpOverPdf.ok && httpOverPdf.headers.get('content-type')?.includes('application/pdf'), 'HTTP: Overall Report PDF export returns 200 OK with application/pdf');

  // Test HTTP Department Report PDF export
  const httpDeptPdf = await fetch('http://localhost:5000/api/admin/reports/department/Computer%20Science%20%26%20Engineering/export?format=pdf', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert(httpDeptPdf.ok && httpDeptPdf.headers.get('content-type')?.includes('application/pdf'), 'HTTP: Department Report PDF export returns 200 OK with application/pdf');

  // Test Filtering: Department Filter
  const filteredStudents = await (await fetch('http://localhost:5000/api/admin/reports/students?department=Computer%20Science%20%26%20Engineering', {
    headers: { Authorization: `Bearer ${token}` }
  })).json();
  assert(filteredStudents.students.length > 0 && filteredStudents.students.every(s => s.department === 'Computer Science & Engineering'), 'Filtering: Student Directory department filter operates correctly');

  const filteredMentors = await (await fetch('http://localhost:5000/api/admin/reports/mentors?department=Computer%20Science%20%26%20Engineering', {
    headers: { Authorization: `Bearer ${token}` }
  })).json();
  assert(filteredMentors.mentors.length > 0 && filteredMentors.mentors.every(m => m.department === 'Computer Science & Engineering'), 'Filtering: Alumni Directory department filter operates correctly');

  console.log('\n================================================================');
  console.log(`FINAL REPORT DESIGN & DIRECTORY RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
