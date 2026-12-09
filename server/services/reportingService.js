import { db, getSetting } from '../db.js';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

/**
 * Normalizes academic year strings into ordinal numbers for proper collegiate sorting:
 * 1st Year -> 1, 2nd Year -> 2, 3rd Year -> 3, 4th Year -> 4.
 */
export function normalizeAcademicYear(yearStr) {
  if (!yearStr) return 99;
  const s = String(yearStr).toLowerCase();
  if (s.includes('1') || s.includes('first') || s.includes('i year') || s.includes('year 1')) return 1;
  if (s.includes('2') || s.includes('second') || s.includes('ii year') || s.includes('year 2')) return 2;
  if (s.includes('3') || s.includes('third') || s.includes('iii year') || s.includes('year 3')) return 3;
  if (s.includes('4') || s.includes('fourth') || s.includes('iv year') || s.includes('year 4') || s.includes('final')) return 4;
  return 5;
}

/**
 * Sorts students strictly by:
 * 1. Department (if multi-department dataset)
 * 2. Academic Year (1st Year -> 2nd Year -> 3rd Year -> 4th Year)
 * 3. Student Name (Alphabetical A-Z)
 */
export function sortStudentsByYearAndName(students) {
  if (!students || !Array.isArray(students)) return [];
  return [...students].sort((a, b) => {
    if (a.department && b.department && a.department !== b.department) {
      const dComp = a.department.localeCompare(b.department);
      if (dComp !== 0) return dComp;
    }
    const yearA = normalizeAcademicYear(a.academic_year);
    const yearB = normalizeAcademicYear(b.academic_year);
    if (yearA !== yearB) {
      return yearA - yearB;
    }
    return (a.name || '').localeCompare(b.name || '');
  });
}

/**
 * INSTITUTION OVERALL REPORT METRICS
 * Gathers complete institution-wide analytics from real SQLite database.
 */
export function getOverallReportData() {
  const generatedAt = new Date().toISOString();
  const defaultCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);

  // 1. Institution Totals
  const totalStudents = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get().c;
  const totalMentors = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'mentor'").get().c;
  const totalFaculty = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'faculty'").get().c;
  const totalAdmins = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get().c;

  const activeAccounts = db.prepare("SELECT COUNT(*) as c FROM users WHERE status = 'active'").get().c;
  const inactiveAccounts = db.prepare("SELECT COUNT(*) as c FROM users WHERE status != 'active'").get().c;

  // 2. Department-wise Summary Comparison (Dynamically retrieved from departments table)
  const deptRows = db.prepare('SELECT name FROM departments ORDER BY name ASC').all();
  const departments = deptRows.length > 0
    ? deptRows.map(d => d.name)
    : [
        'Computer Science & Engineering',
        'Data Science & AI',
        'Electronics & Communication',
        'Information Technology',
        'Mechanical Engineering',
        'Civil Engineering',
        'Biotechnology & Bioengineering',
        'Electrical & Electronics'
      ];

  const departmentComparison = departments.map(dept => {
    const sCount = db.prepare(`
      SELECT COUNT(*) as c FROM users u
      JOIN student_profiles sp ON u.id = sp.user_id
      WHERE u.role = 'student' AND sp.department = ?
    `).get(dept).c;

    const mCount = db.prepare(`
      SELECT COUNT(*) as c FROM users u
      JOIN mentor_profiles mp ON u.id = mp.user_id
      WHERE u.role = 'mentor' AND mp.department = ?
    `).get(dept).c;

    const fCount = db.prepare(`
      SELECT COUNT(*) as c FROM users u
      JOIN faculty_profiles fp ON u.id = fp.user_id
      WHERE u.role = 'faculty' AND fp.department = ?
    `).get(dept).c;

    const assignedCount = db.prepare(`
      SELECT COUNT(*) as c FROM mentor_assignments ma
      JOIN student_profiles sp ON ma.student_id = sp.user_id
      WHERE ma.status = 'active' AND sp.department = ?
    `).get(dept).c;

    const pendingApprovals = db.prepare(`
      SELECT COUNT(*) as c FROM mentor_profiles WHERE department = ? AND approval_status = 'pending'
    `).get(dept).c;

    return {
      department: dept,
      studentCount: sCount,
      mentorCount: mCount,
      facultyCount: fCount,
      assignedMentorships: assignedCount,
      unassignedStudents: Math.max(0, sCount - assignedCount),
      pendingApprovals
    };
  });

  // 3. Mentoring Program & Capacity Statistics
  const mentorLoadRows = db.prepare(`
    SELECT u.id, u.name, mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.approval_status = 'approved' AND u.status = 'active'
  `).all();

  const totalMentorCapacity = mentorLoadRows.reduce((acc, m) => acc + (m.max_mentees || defaultCapacity), 0);
  const currentMenteeAllocation = mentorLoadRows.reduce((acc, m) => acc + (m.active_mentees || 0), 0);
  const availableMentorCapacity = Math.max(0, totalMentorCapacity - currentMenteeAllocation);
  const mentorsAtCapacity = mentorLoadRows.filter(m => (m.active_mentees || 0) >= (m.max_mentees || defaultCapacity)).length;

  const studentsWithMentor = db.prepare("SELECT COUNT(*) as c FROM mentor_assignments WHERE status = 'active'").get().c;
  const studentsAwaitingMentor = Math.max(0, totalStudents - studentsWithMentor);

  const pendingRequests = db.prepare("SELECT COUNT(*) as c FROM mentor_match_requests WHERE status = 'Pending'").get().c;
  const acceptedRequests = db.prepare("SELECT COUNT(*) as c FROM mentor_match_requests WHERE status = 'Accepted'").get().c;
  const rejectedRequests = db.prepare("SELECT COUNT(*) as c FROM mentor_match_requests WHERE status = 'Rejected'").get().c;

  // 4. Data Quality, Verification & Error Reports
  const verifiedStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE verification_status = 'Verified'").get().c;
  const pendingStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE verification_status = 'Pending'").get().c;
  const rejectedStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE verification_status = 'Rejected'").get().c;
  const needsReviewStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE verification_status = 'Needs Review'").get().c;

  const pendingStudentApprovals = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND status = 'pending'").get().c;
  const pendingAlumniApprovals = db.prepare("SELECT COUNT(*) as c FROM mentor_profiles WHERE approval_status = 'pending'").get().c;
  const reportedErrorsPending = db.prepare("SELECT COUNT(*) as c FROM record_error_reports WHERE status = 'pending'").get().c;
  const reportedErrorsResolved = db.prepare("SELECT COUNT(*) as c FROM record_error_reports WHERE status = 'resolved'").get().c;

  // Recent verification and audit activity
  const recentActivity = db.prepare(`
    SELECT al.id, al.action_type, al.target_type, al.target_id, al.description, al.department, al.created_at,
           u.name as actor_name, u.role as actor_role
    FROM audit_logs al
    LEFT JOIN users u ON al.actor_id = u.id
    ORDER BY al.created_at DESC
    LIMIT 15
  `).all();

  return {
    reportType: 'Overall Institutional Mentoring Report',
    collegeName: 'G. Pulla Reddy Engineering College (Autonomous)',
    generatedAt,
    institutionOverview: {
      totalStudents,
      totalMentors,
      totalFaculty,
      totalAdmins,
      totalDepartments: departments.length,
      activeAccounts,
      inactiveAccounts
    },
    departmentComparison,
    mentoringStatistics: {
      totalMentorCapacity,
      currentMenteeAllocation,
      availableMentorCapacity,
      studentsWithMentor,
      studentsAwaitingMentor,
      mentorsAtCapacity,
      totalApprovedMentors: mentorLoadRows.length,
      pendingRequests,
      acceptedRequests,
      rejectedRequests
    },
    approvalsAndQuality: {
      verifiedStudents,
      pendingStudents,
      rejectedStudents,
      needsReviewStudents,
      pendingStudentApprovals,
      pendingAlumniApprovals,
      reportedErrorsPending,
      reportedErrorsResolved,
      recentActivity
    }
  };
}

/**
 * DEPARTMENT-WISE REPORT METRICS
 * Gathers complete metrics strictly filtered by department.
 */
export function getDepartmentReportData(departmentName) {
  const generatedAt = new Date().toISOString();
  const defaultCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);

  // 1. Department Overview Counts
  const totalStudents = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    WHERE u.role = 'student' AND sp.department = ?
  `).get(departmentName).c;

  const totalMentors = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.department = ?
  `).get(departmentName).c;

  const totalFaculty = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN faculty_profiles fp ON u.id = fp.user_id
    WHERE u.role = 'faculty' AND fp.department = ?
  `).get(departmentName).c;

  const pendingApprovals = db.prepare(`
    SELECT COUNT(*) as c FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.department = ? AND mp.approval_status = 'pending'
  `).get(departmentName).c;

  // 2. Mentoring Assignments in this Department
  const assignments = db.prepare(`
    SELECT ma.id, ma.assigned_at, ma.status,
           s.name as student_name, sp.student_id as student_roll, sp.academic_year,
           m.name as mentor_name, mp.company as mentor_company, mp.job_role as mentor_role
    FROM mentor_assignments ma
    JOIN users s ON ma.student_id = s.id
    JOIN student_profiles sp ON s.id = sp.user_id
    JOIN users m ON ma.mentor_id = m.id
    JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE sp.department = ? AND ma.status = 'active'
    ORDER BY ma.assigned_at DESC
  `).all(departmentName);

  const studentsWithMentor = assignments.length;
  const studentsWaiting = Math.max(0, totalStudents - studentsWithMentor);

  // 3. Mentors Capacity and Allocation in this Department
  const departmentMentors = db.prepare(`
    SELECT u.id, u.name, u.email as college_email, mp.alumni_id, mp.company, mp.job_role,
           mp.graduation_year, mp.years_of_experience, mp.approval_status, mp.phone, mp.personal_email,
           mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' AND mp.department = ?
    ORDER BY mp.years_of_experience DESC
  `).all(departmentName);

  const totalCapacity = departmentMentors
    .filter(m => m.approval_status === 'approved')
    .reduce((acc, m) => acc + (m.max_mentees || defaultCapacity), 0);
  const currentAllocation = departmentMentors
    .filter(m => m.approval_status === 'approved')
    .reduce((acc, m) => acc + (m.active_mentees || 0), 0);
  const remainingCapacity = Math.max(0, totalCapacity - currentAllocation);

  // 4. Students in this Department
  const departmentStudents = db.prepare(`
    SELECT u.id, u.name, u.email as college_email, u.status, u.created_at,
           sp.department, sp.student_id as roll_number, sp.academic_year, sp.section,
           sp.verification_status, sp.phone, sp.personal_email,
           sp.career_interests, sp.skills_to_develop,
           m.name as assigned_mentor_name, mp.company as assigned_mentor_company
    FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    LEFT JOIN mentor_assignments ma ON u.id = ma.student_id AND ma.status = 'active'
    LEFT JOIN users m ON ma.mentor_id = m.id
    LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE u.role = 'student' AND sp.department = ?
    ORDER BY 
      CASE 
        WHEN sp.academic_year LIKE '%1%' OR sp.academic_year LIKE '%First%' THEN 1
        WHEN sp.academic_year LIKE '%2%' OR sp.academic_year LIKE '%Second%' THEN 2
        WHEN sp.academic_year LIKE '%3%' OR sp.academic_year LIKE '%Third%' THEN 3
        WHEN sp.academic_year LIKE '%4%' OR sp.academic_year LIKE '%Fourth%' THEN 4
        ELSE 5
      END ASC,
      u.name ASC
  `).all(departmentName);

  // Student verification counts in department
  const verifiedStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE department = ? AND verification_status = 'Verified'").get(departmentName).c;
  const pendingStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE department = ? AND verification_status = 'Pending'").get(departmentName).c;
  const rejectedStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE department = ? AND verification_status = 'Rejected'").get(departmentName).c;
  const needsReviewStudents = db.prepare("SELECT COUNT(*) as c FROM student_profiles WHERE department = ? AND verification_status = 'Needs Review'").get(departmentName).c;

  // 5. Faculty in this Department
  const departmentFaculty = db.prepare(`
    SELECT u.id, u.name, u.email, fp.employee_id, fp.designation, fp.phone, fp.personal_email, fp.approval_status
    FROM users u
    JOIN faculty_profiles fp ON u.id = fp.user_id
    WHERE u.role = 'faculty' AND fp.department = ?
  `).all(departmentName);

  // 6. Error Reports & Quality
  const reportedErrors = db.prepare(`
    SELECT re.id, re.record_type, re.record_id, re.issue_category, re.description, re.status, re.created_at,
           u.name as reporter_name
    FROM record_error_reports re
    LEFT JOIN users u ON re.reported_by = u.id
    WHERE re.department = ?
    ORDER BY re.created_at DESC
  `).all(departmentName);

  // 7. Match Requests in this Department
  const matchRequests = db.prepare(`
    SELECT mr.id, mr.status, mr.created_at, mr.responded_at,
           s.name as student_name, sp.student_id as student_roll,
           m.name as mentor_name, mp.company as mentor_company
    FROM mentor_match_requests mr
    JOIN users s ON mr.student_id = s.id
    JOIN student_profiles sp ON s.id = sp.user_id
    JOIN users m ON mr.mentor_id = m.id
    JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE sp.department = ?
    ORDER BY mr.created_at DESC
  `).all(departmentName);

  return {
    reportType: 'Department Mentoring & Analytics Report',
    collegeName: 'G. Pulla Reddy Engineering College (Autonomous)',
    department: departmentName,
    generatedAt,
    summary: {
      totalStudents,
      totalMentors,
      totalFaculty,
      studentsWithMentor,
      studentsWaiting,
      totalCapacity,
      currentAllocation,
      remainingCapacity,
      pendingApprovals,
      verifiedStudents,
      pendingStudents,
      rejectedStudents,
      needsReviewStudents,
      pendingMatchRequests: matchRequests.filter(r => r.status === 'Pending').length,
      unresolvedErrors: reportedErrors.filter(e => e.status === 'pending').length
    },
    students: departmentStudents,
    mentors: departmentMentors,
    faculty: departmentFaculty,
    assignments,
    matchRequests,
    reportedErrors
  };
}

/**
 * EXPORT TO CSV
 * Generates RFC 4180 compliant CSV string.
 */
export function exportToCSV(data, isOverall = true) {
  const sanitize = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = [];
  rows.push([sanitize('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL')]);
  rows.push([sanitize('ALUMNI MENTORING PROGRAM - OFFICIAL INSTITUTIONAL REPORT')]);
  rows.push([sanitize(`Report: ${data.reportType}`)]);
  if (!isOverall && data.department) {
    rows.push([sanitize(`Department: ${data.department}`)]);
  }
  rows.push([sanitize(`Generated At: ${data.generatedAt}`)]);
  rows.push([]);

  if (isOverall) {
    // Summary
    rows.push([sanitize('--- INSTITUTION SUMMARY ---')]);
    rows.push(['Metric', 'Value'].map(sanitize));
    rows.push(['Total Students', data.institutionOverview.totalStudents].map(sanitize));
    rows.push(['Total Alumni Mentors', data.institutionOverview.totalMentors].map(sanitize));
    rows.push(['Total Faculty Coordinators', data.institutionOverview.totalFaculty].map(sanitize));
    rows.push(['Active Mentorship Allocations', data.mentoringStatistics.studentsWithMentor].map(sanitize));
    rows.push(['Students Awaiting Mentor', data.mentoringStatistics.studentsAwaitingMentor].map(sanitize));
    rows.push(['Total Mentor Capacity', data.mentoringStatistics.totalMentorCapacity].map(sanitize));
    rows.push(['Available Capacity', data.mentoringStatistics.availableMentorCapacity].map(sanitize));
    rows.push([]);

    // Department Breakdown
    rows.push([sanitize('--- DEPARTMENT COMPARISON ---')]);
    rows.push(['Department', 'Students', 'Mentors', 'Faculty', 'Assigned Mentorships', 'Pending Approvals'].map(sanitize));
    for (const d of data.departmentComparison) {
      rows.push([
        d.department,
        d.studentCount,
        d.mentorCount,
        d.facultyCount,
        d.assignedMentorships,
        d.pendingApprovals
      ].map(sanitize));
    }
  } else {
    // Department Specific
    rows.push([sanitize('--- DEPARTMENT SUMMARY ---')]);
    rows.push(['Metric', 'Value'].map(sanitize));
    rows.push(['Department', data.department].map(sanitize));
    rows.push(['Total Students', data.summary.totalStudents].map(sanitize));
    rows.push(['Total Mentors', data.summary.totalMentors].map(sanitize));
    rows.push(['Total Faculty', data.summary.totalFaculty].map(sanitize));
    rows.push(['Students Assigned', data.summary.studentsWithMentor].map(sanitize));
    rows.push(['Students Awaiting Mentor', data.summary.studentsWaiting].map(sanitize));
    rows.push(['Total Capacity', data.summary.totalCapacity].map(sanitize));
    rows.push(['Available Capacity', data.summary.remainingCapacity].map(sanitize));
    rows.push([]);

    // Students Roster
    rows.push([sanitize('--- REGISTERED STUDENTS ---')]);
    rows.push(['Roll Number', 'Student Name', 'College Email', 'Personal Email', 'Phone', 'Academic Year', 'Assigned Mentor'].map(sanitize));
    for (const s of sortStudentsByYearAndName(data.students || [])) {
      rows.push([
        s.roll_number,
        s.name,
        s.college_email,
        s.personal_email || '',
        s.phone || '',
        s.academic_year,
        s.assigned_mentor_name ? `${s.assigned_mentor_name} (${s.assigned_mentor_company || ''})` : 'Unassigned'
      ].map(sanitize));
    }
    rows.push([]);

    // Mentors Roster
    rows.push([sanitize('--- ALUMNI MENTORS ---')]);
    rows.push(['Alumni ID', 'Name', 'College Email', 'Company', 'Job Role', 'Grad Year', 'Experience (Yrs)', 'Active Mentees', 'Approval Status'].map(sanitize));
    for (const m of data.mentors || []) {
      rows.push([
        m.alumni_id || '',
        m.name,
        m.college_email,
        m.company,
        m.job_role,
        m.graduation_year,
        m.years_of_experience,
        `${m.active_mentees || 0}/${m.max_mentees || 3}`,
        m.approval_status
      ].map(sanitize));
    }
  }

  return rows.map(r => r.join(',')).join('\r\n');
}

/**
 * EXPORT TO EXCEL (.xlsx)
 * Generates structured, multi-sheet Excel workbook with styles, headers, and column widths.
 */
export async function exportToExcel(data, isOverall = true) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'G. Pulla Reddy Engineering College - Alumni Mentoring System';
  workbook.created = new Date();

  const brandMocha = '8B5E3C';
  const brandSilver = 'E5E4E2';

  // SHEET 1: Summary KPI Sheet
  const summarySheet = workbook.addWorksheet('Executive Summary');
  summarySheet.columns = [
    { header: 'Indicator / Metric', key: 'metric', width: 38 },
    { header: 'Count / Value', key: 'value', width: 24 }
  ];

  summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
  summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };

  if (isOverall) {
    summarySheet.addRow({ metric: 'Institution', value: data.collegeName });
    summarySheet.addRow({ metric: 'Report Scope', value: data.reportType });
    summarySheet.addRow({ metric: 'Generated At', value: data.generatedAt });
    summarySheet.addRow({ metric: 'Total Students Registered', value: data.institutionOverview.totalStudents });
    summarySheet.addRow({ metric: 'Total Alumni Mentors Registered', value: data.institutionOverview.totalMentors });
    summarySheet.addRow({ metric: 'Total Faculty Coordinators', value: data.institutionOverview.totalFaculty });
    summarySheet.addRow({ metric: 'Active Mentoring Assignments', value: data.mentoringStatistics.studentsWithMentor });
    summarySheet.addRow({ metric: 'Students Awaiting Mentorship', value: data.mentoringStatistics.studentsAwaitingMentor });
    summarySheet.addRow({ metric: 'Total Mentor Capacity', value: data.mentoringStatistics.totalMentorCapacity });
    summarySheet.addRow({ metric: 'Remaining Available Capacity', value: data.mentoringStatistics.availableMentorCapacity });
    summarySheet.addRow({ metric: 'Mentors at Full Capacity', value: data.mentoringStatistics.mentorsAtCapacity });
    summarySheet.addRow({ metric: 'Pending Match Requests', value: data.mentoringStatistics.pendingRequests });

    // SHEET 2: Department Comparison
    const deptSheet = workbook.addWorksheet('Department Comparison');
    deptSheet.columns = [
      { header: 'Department', key: 'department', width: 34 },
      { header: 'Students', key: 'studentCount', width: 14 },
      { header: 'Mentors', key: 'mentorCount', width: 14 },
      { header: 'Faculty', key: 'facultyCount', width: 14 },
      { header: 'Assigned Mentorships', key: 'assignedMentorships', width: 22 },
      { header: 'Unassigned Students', key: 'unassignedStudents', width: 20 },
      { header: 'Pending Approvals', key: 'pendingApprovals', width: 18 }
    ];
    deptSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    deptSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };
    data.departmentComparison.forEach(d => deptSheet.addRow(d));

  } else {
    summarySheet.addRow({ metric: 'Department', value: data.department });
    summarySheet.addRow({ metric: 'Report Scope', value: data.reportType });
    summarySheet.addRow({ metric: 'Generated At', value: data.generatedAt });
    summarySheet.addRow({ metric: 'Total Department Students', value: data.summary.totalStudents });
    summarySheet.addRow({ metric: 'Total Department Mentors', value: data.summary.totalMentors });
    summarySheet.addRow({ metric: 'Total Department Faculty', value: data.summary.totalFaculty });
    summarySheet.addRow({ metric: 'Assigned Mentorships', value: data.summary.studentsWithMentor });
    summarySheet.addRow({ metric: 'Students Awaiting Match', value: data.summary.studentsWaiting });
    summarySheet.addRow({ metric: 'Department Mentor Capacity', value: data.summary.totalCapacity });
    summarySheet.addRow({ metric: 'Remaining Capacity', value: data.summary.remainingCapacity });
    summarySheet.addRow({ metric: 'Pending Mentor Approvals', value: data.summary.pendingApprovals });
    summarySheet.addRow({ metric: 'Unresolved Data Issues', value: data.summary.unresolvedErrors });

    // SHEET 2: Students
    const studentSheet = workbook.addWorksheet('Students');
    studentSheet.columns = [
      { header: 'Roll Number', key: 'roll_number', width: 16 },
      { header: 'Full Name', key: 'name', width: 26 },
      { header: 'College Email', key: 'college_email', width: 28 },
      { header: 'Personal Email', key: 'personal_email', width: 28 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'Academic Year', key: 'academic_year', width: 16 },
      { header: 'Assigned Mentor', key: 'assigned_mentor_name', width: 26 },
      { header: 'Mentor Organization', key: 'assigned_mentor_company', width: 24 }
    ];
    studentSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    studentSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };
    sortStudentsByYearAndName(data.students || []).forEach(s => studentSheet.addRow({
      ...s,
      assigned_mentor_name: s.assigned_mentor_name || 'Unassigned',
      assigned_mentor_company: s.assigned_mentor_company || '-'
    }));

    // SHEET 3: Alumni & Mentors
    const mentorSheet = workbook.addWorksheet('Alumni & Mentors');
    mentorSheet.columns = [
      { header: 'Alumni ID', key: 'alumni_id', width: 16 },
      { header: 'Full Name', key: 'name', width: 26 },
      { header: 'Company', key: 'company', width: 24 },
      { header: 'Job Role', key: 'job_role', width: 26 },
      { header: 'Grad Year', key: 'graduation_year', width: 14 },
      { header: 'Experience (Yrs)', key: 'years_of_experience', width: 16 },
      { header: 'Active Mentees', key: 'active_mentees', width: 16 },
      { header: 'Max Capacity', key: 'max_mentees', width: 14 },
      { header: 'Approval Status', key: 'approval_status', width: 16 }
    ];
    mentorSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    mentorSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };
    (data.mentors || []).forEach(m => mentorSheet.addRow(m));

    // SHEET 4: Faculty
    const facSheet = workbook.addWorksheet('Faculty');
    facSheet.columns = [
      { header: 'Employee ID', key: 'employee_id', width: 16 },
      { header: 'Name', key: 'name', width: 26 },
      { header: 'Designation', key: 'designation', width: 26 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Phone', key: 'phone', width: 18 }
    ];
    facSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    facSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };
    (data.faculty || []).forEach(f => facSheet.addRow(f));

    // SHEET 5: Mentoring Assignments
    const assignSheet = workbook.addWorksheet('Mentoring Assignments');
    assignSheet.columns = [
      { header: 'Student Name', key: 'student_name', width: 26 },
      { header: 'Student Roll', key: 'student_roll', width: 16 },
      { header: 'Year', key: 'academic_year', width: 14 },
      { header: 'Assigned Mentor', key: 'mentor_name', width: 26 },
      { header: 'Company', key: 'mentor_company', width: 24 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Assigned Date', key: 'assigned_at', width: 20 }
    ];
    assignSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    assignSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };
    (data.assignments || []).forEach(a => assignSheet.addRow(a));
  }

  return await workbook.xlsx.writeBuffer();
}

/**
 * EXPORT TO PDF
 * Generates clean, institutional PDF reports using PDFKit with collegiate branding and aligned tables.
 */
export function exportToPDF(data, isOverall = true) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape', bufferPages: true });
      const buffers = [];

      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      // Colors
      const mocha = '#8B5E3C';
      const charcoal = '#2D2926';
      const grey = '#625B57';
      const lightBg = '#F8F7F5';
      const cardBorder = '#E5E4E2';

      const pageWidth = 841.89;
      const margin = 40;
      const contentWidth = pageWidth - (margin * 2); // 761.89 pt

      if (isOverall) {
        // --- 1. OVERALL INSTITUTIONAL REPORT ---

        // Header Banner
        doc.rect(margin, 35, contentWidth, 54).fill(mocha);
        doc.fillColor('#FFFFFF')
           .fontSize(14)
           .font('Helvetica-Bold')
           .text('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL', margin + 14, 45);

        doc.fontSize(9.5)
           .font('Helvetica')
           .text('Alumni Mentoring Program — Overall Institutional Mentoring Report', margin + 14, 63);

        const genText = `Generated: ${new Date(data.generatedAt).toLocaleString()}`;
        doc.fontSize(8.5)
           .font('Helvetica')
           .text(genText, margin + contentWidth - 280, 63, { width: 266, align: 'right' });

        let currentY = 102;

        // Section: Summary Key Performance Indicators (8 Cards in 4x2 Grid)
        doc.fillColor(charcoal)
           .fontSize(11)
           .font('Helvetica-Bold')
           .text('Key Performance Indicators (Institution-Wide)', margin, currentY);
        currentY += 18;

        const kpis = [
          { label: 'Total Registered Students', val: data.institutionOverview?.totalStudents ?? 0 },
          { label: 'Total Alumni Mentors', val: data.institutionOverview?.totalMentors ?? 0 },
          { label: 'Total Faculty Coordinators', val: data.institutionOverview?.totalFaculty ?? 0 },
          { label: 'Active Mentorship Matches', val: data.mentoringStatistics?.studentsWithMentor ?? 0 },
          { label: 'Students Awaiting Mentor', val: data.mentoringStatistics?.studentsAwaitingMentor ?? 0 },
          { label: 'Total Mentor Capacity', val: data.mentoringStatistics?.totalMentorCapacity ?? 0 },
          { label: 'Remaining Available Capacity', val: data.mentoringStatistics?.availableMentorCapacity ?? 0 },
          { label: 'Mentors at Full Capacity', val: data.mentoringStatistics?.mentorsAtCapacity ?? 0 }
        ];

        const cardCols = 4;
        const gapX = 12;
        const gapY = 8;
        const cardW = (contentWidth - ((cardCols - 1) * gapX)) / cardCols; // ~181.47
        const cardH = 46;

        kpis.forEach((kpi, idx) => {
          const c = idx % cardCols;
          const r = Math.floor(idx / cardCols);
          const cx = margin + c * (cardW + gapX);
          const cy = currentY + r * (cardH + gapY);

          // Card Background & Border
          doc.rect(cx, cy, cardW, cardH).fillAndStroke(lightBg, cardBorder);

          // Left Mocha Accent Stripe
          doc.rect(cx, cy, 4, cardH).fill(mocha);

          // Label inside card
          doc.fillColor(grey)
             .font('Helvetica-Bold')
             .fontSize(7.5)
             .text(kpi.label.toUpperCase(), cx + 12, cy + 8, { width: cardW - 18, lineBreak: false });

          // Value inside card
          doc.fillColor(charcoal)
             .font('Helvetica-Bold')
             .fontSize(16)
             .text(String(kpi.val ?? 0), cx + 12, cy + 22, { width: cardW - 18, lineBreak: false });
        });

        currentY += (2 * (cardH + gapY)) + 16;

        // Section: Department-Wise Breakdown Table
        doc.fillColor(charcoal)
           .fontSize(11)
           .font('Helvetica-Bold')
           .text('Department-Wise Breakdown', margin, currentY);
        currentY += 16;

        const cols = [
          { name: 'Department', w: 221.89, align: 'left' },
          { name: 'Students', w: 90, align: 'center' },
          { name: 'Mentors', w: 90, align: 'center' },
          { name: 'Faculty', w: 90, align: 'center' },
          { name: 'Assigned', w: 90, align: 'center' },
          { name: 'Unassigned', w: 90, align: 'center' },
          { name: 'Pending', w: 90, align: 'center' }
        ];

        // Header Row
        doc.rect(margin, currentY, contentWidth, 22).fill(mocha);
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);

        let colX = margin;
        cols.forEach(c => {
          const textX = c.align === 'left' ? colX + 8 : colX;
          const textW = c.align === 'left' ? c.w - 12 : c.w;
          doc.text(c.name, textX, currentY + 6, { width: textW, align: c.align });
          colX += c.w;
        });
        currentY += 22;

        // Data Rows
        let totS = 0, totM = 0, totF = 0, totA = 0, totU = 0, totP = 0;

        (data.departmentComparison || []).forEach((d, i) => {
          if (currentY > 520) {
            doc.addPage();
            currentY = 40;
          }

          const sCount = d.studentCount ?? 0;
          const mCount = d.mentorCount ?? 0;
          const fCount = d.facultyCount ?? 0;
          const aCount = d.assignedMentorships ?? 0;
          const uCount = d.unassignedStudents ?? 0;
          const pCount = d.pendingApprovals ?? 0;

          totS += sCount;
          totM += mCount;
          totF += fCount;
          totA += aCount;
          totU += uCount;
          totP += pCount;

          const rowBg = i % 2 === 0 ? '#FFFFFF' : lightBg;
          doc.rect(margin, currentY, contentWidth, 20).fill(rowBg);
          doc.rect(margin, currentY + 19.5, contentWidth, 0.5).fill(cardBorder);

          doc.fillColor(charcoal).font('Helvetica').fontSize(8);

          let rx = margin;
          const values = [
            { text: d.department || '-', align: 'left' },
            { text: String(sCount), align: 'center' },
            { text: String(mCount), align: 'center' },
            { text: String(fCount), align: 'center' },
            { text: String(aCount), align: 'center' },
            { text: String(uCount), align: 'center' },
            { text: String(pCount), align: 'center' }
          ];

          values.forEach((v, vIdx) => {
            const cw = cols[vIdx].w;
            const tx = v.align === 'left' ? rx + 8 : rx;
            const tw = v.align === 'left' ? cw - 12 : cw;
            doc.text(v.text, tx, currentY + 5, { width: tw, align: v.align });
            rx += cw;
          });

          currentY += 20;
        });

        // Totals Row
        doc.rect(margin, currentY, contentWidth, 22).fill('#EAE8E5');
        doc.rect(margin, currentY + 21.5, contentWidth, 0.5).fill(mocha);
        doc.fillColor(charcoal).font('Helvetica-Bold').fontSize(8.5);

        let tx = margin;
        const totals = [
          { text: 'Total Institution-Wide', align: 'left' },
          { text: String(totS), align: 'center' },
          { text: String(totM), align: 'center' },
          { text: String(totF), align: 'center' },
          { text: String(totA), align: 'center' },
          { text: String(totU), align: 'center' },
          { text: String(totP), align: 'center' }
        ];

        totals.forEach((v, vIdx) => {
          const cw = cols[vIdx].w;
          const pos = v.align === 'left' ? tx + 8 : tx;
          const tw = v.align === 'left' ? cw - 12 : cw;
          doc.text(v.text, pos, currentY + 6, { width: tw, align: v.align });
          tx += cw;
        });

      } else {
        // --- 2. DEPARTMENT-WISE REPORT ---

        // Header Banner
        doc.rect(margin, 35, contentWidth, 54).fill(mocha);
        doc.fillColor('#FFFFFF')
           .fontSize(14)
           .font('Helvetica-Bold')
           .text('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL', margin + 14, 45);

        doc.fontSize(9.5)
           .font('Helvetica')
           .text(`Alumni Mentoring Program — Department Mentoring Report (${data.department})`, margin + 14, 63);

        const genText = `Generated: ${new Date(data.generatedAt).toLocaleString()}`;
        doc.fontSize(8.5)
           .font('Helvetica')
           .text(genText, margin + contentWidth - 280, 63, { width: 266, align: 'right' });

        let currentY = 102;

        // Section: Department Key Performance Indicators (8 Cards in 4x2 Grid)
        doc.fillColor(charcoal)
           .fontSize(11)
           .font('Helvetica-Bold')
           .text(`Department Overview KPIs — ${data.department}`, margin, currentY);
        currentY += 18;

        const deptKpis = [
          { label: 'Total Department Students', val: data.summary?.totalStudents ?? 0 },
          { label: 'Total Department Mentors', val: data.summary?.totalMentors ?? 0 },
          { label: 'Faculty Coordinators', val: data.summary?.totalFaculty ?? 0 },
          { label: 'Active Mentorship Matches', val: data.summary?.studentsWithMentor ?? 0 },
          { label: 'Students Awaiting Match', val: data.summary?.studentsWaiting ?? 0 },
          { label: 'Department Total Capacity', val: data.summary?.totalCapacity ?? 0 },
          { label: 'Remaining Available Capacity', val: data.summary?.remainingCapacity ?? 0 },
          { label: 'Pending Mentor Approvals', val: data.summary?.pendingApprovals ?? 0 }
        ];

        const cardCols = 4;
        const gapX = 12;
        const gapY = 8;
        const cardW = (contentWidth - ((cardCols - 1) * gapX)) / cardCols;
        const cardH = 46;

        deptKpis.forEach((kpi, idx) => {
          const c = idx % cardCols;
          const r = Math.floor(idx / cardCols);
          const cx = margin + c * (cardW + gapX);
          const cy = currentY + r * (cardH + gapY);

          doc.rect(cx, cy, cardW, cardH).fillAndStroke(lightBg, cardBorder);
          doc.rect(cx, cy, 4, cardH).fill(mocha);

          doc.fillColor(grey)
             .font('Helvetica-Bold')
             .fontSize(7.5)
             .text(kpi.label.toUpperCase(), cx + 12, cy + 8, { width: cardW - 18, lineBreak: false });

          doc.fillColor(charcoal)
             .font('Helvetica-Bold')
             .fontSize(16)
             .text(String(kpi.val ?? 0), cx + 12, cy + 22, { width: cardW - 18, lineBreak: false });
        });

        currentY += (2 * (cardH + gapY)) + 16;

        // Section: Department Enrolled Students Roster
        const renderDeptRosterHeader = (yPos) => {
          doc.rect(margin, yPos, contentWidth, 22).fill(mocha);
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
          doc.text('Roll Number', margin + 8, yPos + 6, { width: 100 });
          doc.text('Student Name', margin + 115, yPos + 6, { width: 175 });
          doc.text('Academic Year', margin + 295, yPos + 6, { width: 95 });
          doc.text('College Email', margin + 395, yPos + 6, { width: 175 });
          doc.text('Assigned Mentor', margin + 575, yPos + 6, { width: 180 });
        };

        doc.fillColor(charcoal)
           .fontSize(11)
           .font('Helvetica-Bold')
           .text(`Enrolled Students Roster (${data.students?.length || 0} students)`, margin, currentY);
        currentY += 16;

        renderDeptRosterHeader(currentY);
        currentY += 22;

        sortStudentsByYearAndName(data.students || []).forEach((s, i) => {
          if (currentY > 520) {
            doc.addPage();
            currentY = 40;
            renderDeptRosterHeader(currentY);
            currentY += 22;
          }

          const rowBg = i % 2 === 0 ? '#FFFFFF' : lightBg;
          doc.rect(margin, currentY, contentWidth, 20).fill(rowBg);
          doc.rect(margin, currentY + 19.5, contentWidth, 0.5).fill(cardBorder);

          doc.fillColor(charcoal).font('Helvetica').fontSize(8);
          doc.text(s.roll_number || '-', margin + 8, currentY + 5, { width: 100 });
          doc.font('Helvetica-Bold').text(s.name || '-', margin + 115, currentY + 5, { width: 175 });
          doc.font('Helvetica').text(s.academic_year || '-', margin + 295, currentY + 5, { width: 95 });
          doc.text(s.college_email || '-', margin + 395, currentY + 5, { width: 175 });

          const mentorStr = s.assigned_mentor_name
            ? `${s.assigned_mentor_name} (${s.assigned_mentor_company || 'Alumni'})`
            : 'Awaiting Match';
          if (s.assigned_mentor_name) {
            doc.fillColor('#2E7D32').font('Helvetica-Bold');
          } else {
            doc.fillColor('#B78103').font('Helvetica');
          }
          doc.text(mentorStr, margin + 575, currentY + 5, { width: 180 });

          currentY += 20;
        });
      }

      // Footer with Page Numbers on all pages
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.rect(margin, 555, contentWidth, 0.5).fill(cardBorder);
        const reportTitle = isOverall
          ? 'Overall Institutional Mentoring Report'
          : `Department Mentoring Report (${data.department})`;
        doc.fontSize(8)
           .fillColor(grey)
           .font('Helvetica')
           .text(
             `Page ${i + 1} of ${range.count} • G. Pulla Reddy Engineering College (Autonomous), Kurnool — ${reportTitle}`,
             margin,
             562,
             { align: 'center', width: contentWidth }
           );
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ====================================================
// SEPARATE DIRECTORY SERVICES (STUDENT & ALUMNI)
// ====================================================

/**
 * GET STUDENT DIRECTORY DATA
 */
export function getStudentDirectoryData(department = 'all', status = 'all', search = '') {
  let query = `
    SELECT u.id, u.name, u.email as college_email, u.status as verification_status, u.created_at as registration_date,
           sp.student_id as student_roll, sp.department, sp.academic_year, sp.phone, sp.personal_email,
           sp.career_interests, sp.skills_to_develop,
           m.name as mentor_name, mp.company as mentor_company, ma.status as assignment_status, ma.assigned_at
     FROM users u
    JOIN student_profiles sp ON u.id = sp.user_id
    LEFT JOIN mentor_assignments ma ON u.id = ma.student_id AND ma.status = 'active'
    LEFT JOIN users m ON ma.mentor_id = m.id
    LEFT JOIN mentor_profiles mp ON m.id = mp.user_id
    WHERE u.role = 'student'
  `;
  const params = [];

  if (department && department !== 'all') {
    query += ' AND sp.department = ?';
    params.push(department);
  }

  if (status === 'assigned') {
    query += " AND ma.status = 'active'";
  } else if (status === 'unassigned') {
    query += " AND (ma.status IS NULL OR ma.status != 'active')";
  } else if (status && status !== 'all') {
    query += ' AND u.status = ?';
    params.push(status);
  }

  if (search && search.trim()) {
    query += ' AND (u.name LIKE ? OR sp.student_id LIKE ? OR u.email LIKE ? OR sp.personal_email LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term, term, term);
  }

  query += ` ORDER BY sp.department ASC,
    CASE 
      WHEN sp.academic_year LIKE '%1%' OR sp.academic_year LIKE '%First%' THEN 1
      WHEN sp.academic_year LIKE '%2%' OR sp.academic_year LIKE '%Second%' THEN 2
      WHEN sp.academic_year LIKE '%3%' OR sp.academic_year LIKE '%Third%' THEN 3
      WHEN sp.academic_year LIKE '%4%' OR sp.academic_year LIKE '%Fourth%' THEN 4
      ELSE 5
    END ASC,
    u.name ASC`;
  const students = db.prepare(query).all(...params);

  const mapped = students.map(s => ({
    ...s,
    student_id: s.student_roll || s.id,
    academic_year: s.academic_year || 'N/A'
  }));

  return sortStudentsByYearAndName(mapped);
}

/**
 * EXPORT STUDENT DIRECTORY TO CSV (EXACTLY 4 COLUMNS)
 * Columns: Student ID, Student Name, Department, Year
 */
export function exportStudentDirectoryToCSV(students, department = 'all') {
  const data = (students && Array.isArray(students)) ? students : getStudentDirectoryData(department);
  const sortedStudents = sortStudentsByYearAndName(data);
  const sanitize = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = [];
  rows.push([sanitize('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL')]);
  rows.push([sanitize('ALUMNI MENTORING PROGRAM — OFFICIAL STUDENT DIRECTORY')]);
  rows.push([sanitize(`Department Filter: ${department === 'all' ? 'All Departments' : department}`)]);
  rows.push([sanitize(`Generated At: ${new Date().toISOString()}`)]);
  rows.push([sanitize(`Total Students Listed: ${sortedStudents.length}`)]);
  rows.push([]);

  // Exactly four columns
  rows.push([
    'Student ID',
    'Student Name',
    'Department',
    'Year'
  ].map(sanitize));

  for (const s of sortedStudents) {
    rows.push([
      s.student_roll || s.student_id || s.id || '-',
      s.name || '-',
      s.department || '-',
      s.academic_year || '-'
    ].map(sanitize));
  }

  return rows.map(r => r.join(',')).join('\r\n');
}

/**
 * EXPORT STUDENT DIRECTORY TO EXCEL (.xlsx) (EXACTLY 4 COLUMNS)
 * Columns: Student ID, Student Name, Department, Year
 */
export async function exportStudentDirectoryToExcel(students, department = 'all') {
  const data = (students && Array.isArray(students)) ? students : getStudentDirectoryData(department);
  const sortedStudents = sortStudentsByYearAndName(data);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'G. Pulla Reddy Engineering College - Alumni Mentoring System';
  workbook.created = new Date();

  const brandMocha = '8B5E3C';

  // Sheet: Official Student Directory
  const sheet = workbook.addWorksheet('Official Student Directory');
  sheet.columns = [
    { header: 'Student ID', key: 'student_id', width: 22 },
    { header: 'Student Name', key: 'name', width: 32 },
    { header: 'Department', key: 'department', width: 38 },
    { header: 'Year', key: 'academic_year', width: 18 }
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };

  sortedStudents.forEach(s => {
    sheet.addRow({
      student_id: s.student_roll || s.student_id || s.id || '-',
      name: s.name || '-',
      department: s.department || '-',
      academic_year: s.academic_year || '-'
    });
  });

  return await workbook.xlsx.writeBuffer();
}

/**
 * EXPORT STUDENT DIRECTORY TO PDF (EXACTLY 4 COLUMNS)
 * Columns: Student ID, Student Name, Department, Year
 */
export function exportStudentDirectoryToPDF(students, department = 'all') {
  const data = (students && Array.isArray(students)) ? students : getStudentDirectoryData(department);
  const sortedStudents = sortStudentsByYearAndName(data);
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape', bufferPages: true });
      const buffers = [];

      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      const mocha = '#8B5E3C';
      const charcoal = '#2D2926';
      const grey = '#625B57';
      const lightBg = '#F8F7F5';
      const cardBorder = '#E5E4E2';

      const pageWidth = 841.89;
      const margin = 40;
      const contentWidth = pageWidth - (margin * 2); // 761.89 pt

      // EXACTLY 4 COLUMNS
      const cols = [
        { name: 'Student ID', w: 141.89, align: 'left' },
        { name: 'Student Name', w: 230, align: 'left' },
        { name: 'Department', w: 270, align: 'left' },
        { name: 'Year', w: 120, align: 'center' }
      ];

      const renderHeader = (isFirstPage) => {
        if (isFirstPage) {
          doc.rect(margin, 35, contentWidth, 54).fill(mocha);
          doc.fillColor('#FFFFFF')
             .fontSize(14)
             .font('Helvetica-Bold')
             .text('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL', margin + 14, 45);

          doc.fontSize(9.5)
             .font('Helvetica')
             .text('Alumni Mentoring Program — Official Student Directory', margin + 14, 63);

          const deptLabel = department === 'all' ? 'All Departments' : department;
          const metaText = `Scope: ${deptLabel} • Total Students: ${sortedStudents.length} • Generated: ${new Date().toLocaleString()}`;
          doc.fontSize(8.5)
             .font('Helvetica')
             .text(metaText, margin + contentWidth - 360, 63, { width: 346, align: 'right' });
        }

        const tableY = isFirstPage ? 102 : 40;

        // Table Column Header
        doc.rect(margin, tableY, contentWidth, 22).fill(mocha);
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);

        let cx = margin;
        cols.forEach(c => {
          const tx = c.align === 'left' ? cx + 8 : cx;
          const tw = c.align === 'left' ? c.w - 12 : c.w;
          doc.text(c.name, tx, tableY + 6, { width: tw, align: c.align });
          cx += c.w;
        });

        return tableY + 22;
      };

      let currentY = renderHeader(true);

      sortedStudents.forEach((s, idx) => {
        if (currentY > 520) {
          doc.addPage();
          currentY = renderHeader(false);
        }

        const rowBg = idx % 2 === 0 ? '#FFFFFF' : lightBg;
        doc.rect(margin, currentY, contentWidth, 20).fill(rowBg);
        doc.rect(margin, currentY + 19.5, contentWidth, 0.5).fill(cardBorder);

        doc.fillColor(charcoal).font('Helvetica').fontSize(8);

        const sid = s.student_roll || s.student_id || s.id || '-';
        const sname = s.name || '-';
        const sdept = s.department || '-';
        const syear = s.academic_year || '-';

        let rx = margin;
        const vals = [
          { text: String(sid), align: 'left', bold: false },
          { text: String(sname), align: 'left', bold: true },
          { text: String(sdept), align: 'left', bold: false },
          { text: String(syear), align: 'center', bold: false }
        ];

        vals.forEach((v, vIdx) => {
          const cw = cols[vIdx].w;
          const tx = v.align === 'left' ? rx + 8 : rx;
          const tw = v.align === 'left' ? cw - 12 : cw;
          if (v.bold) doc.font('Helvetica-Bold');
          else doc.font('Helvetica');
          doc.text(v.text, tx, currentY + 5, { width: tw, align: v.align });
          rx += cw;
        });

        currentY += 20;
      });

      // Page Footers
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.rect(margin, 555, contentWidth, 0.5).fill(cardBorder);
        doc.fontSize(8)
           .fillColor(grey)
           .font('Helvetica')
           .text(
             `Page ${i + 1} of ${range.count} • G. Pulla Reddy Engineering College (Autonomous), Kurnool — Official Student Directory`,
             margin,
             562,
             { align: 'center', width: contentWidth }
           );
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * GET ALUMNI DIRECTORY DATA
 */
export function getAlumniDirectoryData(department = 'all', approval = 'all', search = '') {
  const defaultCapacity = parseInt(getSetting('default_mentor_capacity', '3'), 10);
  let query = `
    SELECT u.id, u.name, u.email as college_email, u.status as account_status, u.created_at as registration_date,
           mp.alumni_id, mp.department, mp.graduation_year, mp.company, mp.job_role,
           mp.industry, mp.years_of_experience, mp.areas_of_expertise, mp.phone, mp.personal_email,
           mp.approval_status, mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor'
  `;
  const params = [];

  if (department && department !== 'all') {
    query += ' AND mp.department = ?';
    params.push(department);
  }

  if (approval && approval !== 'all') {
    query += ' AND mp.approval_status = ?';
    params.push(approval);
  }

  if (search && search.trim()) {
    query += ' AND (u.name LIKE ? OR mp.alumni_id LIKE ? OR u.email LIKE ? OR mp.company LIKE ? OR mp.job_role LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term, term, term, term);
  }

  query += ' ORDER BY mp.department ASC, mp.years_of_experience DESC, u.name ASC';
  const mentors = db.prepare(query).all(...params);

  return mentors.map(m => {
    const maxMentees = m.max_mentees || defaultCapacity;
    const activeCount = m.active_mentees || 0;
    const batch = m.graduation_year ? String(m.graduation_year) : null;
    const exp = (m.years_of_experience !== null && m.years_of_experience !== undefined) ? `${m.years_of_experience} yrs` : null;
    const batch_exp = (batch && exp) ? `${batch} / ${exp}` : batch ? `${batch} / N/A` : exp ? `N/A / ${exp}` : 'N/A';
    const capacity = `${activeCount} / ${maxMentees}`;

    return {
      ...m,
      max_mentees: maxMentees,
      active_mentees: activeCount,
      available_slots: Math.max(0, maxMentees - activeCount),
      batch_exp,
      capacity
    };
  });
}

/**
 * EXPORT ALUMNI DIRECTORY TO CSV (EXACTLY 5 COLUMNS)
 * Columns: Alumni ID, Mentor Name, Department, Batch / Exp, Capacity
 */
export function exportAlumniDirectoryToCSV(mentors, department = 'all') {
  const sanitize = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = [];
  rows.push([sanitize('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL')]);
  rows.push([sanitize('ALUMNI MENTORING PROGRAM — OFFICIAL ALUMNI DIRECTORY')]);
  rows.push([sanitize(`Department Filter: ${department === 'all' ? 'All Departments' : department}`)]);
  rows.push([sanitize(`Generated At: ${new Date().toISOString()}`)]);
  rows.push([sanitize(`Total Alumni Mentors Listed: ${mentors.length}`)]);
  rows.push([]);

  // Exactly five columns
  rows.push([
    'Alumni ID',
    'Mentor Name',
    'Department',
    'Batch / Exp',
    'Capacity'
  ].map(sanitize));

  for (const m of mentors) {
    const batchExp = m.batch_exp || (m.graduation_year ? `${m.graduation_year} / ${m.years_of_experience ? m.years_of_experience + ' yrs' : 'N/A'}` : 'N/A');
    const cap = m.capacity || `${m.active_mentees || 0} / ${m.max_mentees || 3}`;

    rows.push([
      m.alumni_id || m.id || '-',
      m.name || '-',
      m.department || '-',
      batchExp,
      cap
    ].map(sanitize));
  }

  return rows.map(r => r.join(',')).join('\r\n');
}

/**
 * EXPORT ALUMNI DIRECTORY TO EXCEL (.xlsx) (EXACTLY 5 COLUMNS)
 * Columns: Alumni ID, Mentor Name, Department, Batch / Exp, Capacity
 */
export async function exportAlumniDirectoryToExcel(mentors, department = 'all') {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'G. Pulla Reddy Engineering College - Alumni Mentoring System';
  workbook.created = new Date();

  const brandMocha = '8B5E3C';

  // Sheet: Official Alumni Directory
  const sheet = workbook.addWorksheet('Official Alumni Directory');
  sheet.columns = [
    { header: 'Alumni ID', key: 'alumni_id', width: 22 },
    { header: 'Mentor Name', key: 'name', width: 32 },
    { header: 'Department', key: 'department', width: 38 },
    { header: 'Batch / Exp', key: 'batch_exp', width: 20 },
    { header: 'Capacity', key: 'capacity', width: 18 }
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: brandMocha } };

  mentors.forEach(m => {
    const batchExp = m.batch_exp || (m.graduation_year ? `${m.graduation_year} / ${m.years_of_experience ? m.years_of_experience + ' yrs' : 'N/A'}` : 'N/A');
    const cap = m.capacity || `${m.active_mentees || 0} / ${m.max_mentees || 3}`;

    sheet.addRow({
      alumni_id: m.alumni_id || m.id || '-',
      name: m.name || '-',
      department: m.department || '-',
      batch_exp: batchExp,
      capacity: cap
    });
  });

  return await workbook.xlsx.writeBuffer();
}

/**
 * EXPORT ALUMNI DIRECTORY TO PDF (EXACTLY 5 COLUMNS)
 * Columns: Alumni ID, Mentor Name, Department, Batch / Exp, Capacity
 */
export function exportAlumniDirectoryToPDF(mentors, department = 'all') {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape', bufferPages: true });
      const buffers = [];

      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      const mocha = '#8B5E3C';
      const charcoal = '#2D2926';
      const grey = '#625B57';
      const lightBg = '#F8F7F5';
      const cardBorder = '#E5E4E2';

      const pageWidth = 841.89;
      const margin = 40;
      const contentWidth = pageWidth - (margin * 2); // 761.89 pt

      // EXACTLY 5 COLUMNS
      const cols = [
        { name: 'Alumni ID', w: 131.89, align: 'left' },
        { name: 'Mentor Name', w: 210, align: 'left' },
        { name: 'Department', w: 240, align: 'left' },
        { name: 'Batch / Exp', w: 100, align: 'center' },
        { name: 'Capacity', w: 80, align: 'center' }
      ];

      const renderHeader = (isFirstPage) => {
        if (isFirstPage) {
          doc.rect(margin, 35, contentWidth, 54).fill(mocha);
          doc.fillColor('#FFFFFF')
             .fontSize(14)
             .font('Helvetica-Bold')
             .text('G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL', margin + 14, 45);

          doc.fontSize(9.5)
             .font('Helvetica')
             .text('Alumni Mentoring Program — Official Alumni Directory', margin + 14, 63);

          const deptLabel = department === 'all' ? 'All Departments' : department;
          const metaText = `Scope: ${deptLabel} • Total Mentors: ${mentors.length} • Generated: ${new Date().toLocaleString()}`;
          doc.fontSize(8.5)
             .font('Helvetica')
             .text(metaText, margin + contentWidth - 360, 63, { width: 346, align: 'right' });
        }

        const tableY = isFirstPage ? 102 : 40;

        // Table Column Header
        doc.rect(margin, tableY, contentWidth, 22).fill(mocha);
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);

        let cx = margin;
        cols.forEach(c => {
          const tx = c.align === 'left' ? cx + 8 : cx;
          const tw = c.align === 'left' ? c.w - 12 : c.w;
          doc.text(c.name, tx, tableY + 6, { width: tw, align: c.align });
          cx += c.w;
        });

        return tableY + 22;
      };

      let currentY = renderHeader(true);

      mentors.forEach((m, idx) => {
        if (currentY > 520) {
          doc.addPage();
          currentY = renderHeader(false);
        }

        const rowBg = idx % 2 === 0 ? '#FFFFFF' : lightBg;
        doc.rect(margin, currentY, contentWidth, 20).fill(rowBg);
        doc.rect(margin, currentY + 19.5, contentWidth, 0.5).fill(cardBorder);

        doc.fillColor(charcoal).font('Helvetica').fontSize(8);

        const mid = m.alumni_id || m.id || '-';
        const mname = m.name || '-';
        const mdept = m.department || '-';
        const batchExp = m.batch_exp || (m.graduation_year ? `${m.graduation_year} / ${m.years_of_experience ? m.years_of_experience + ' yrs' : 'N/A'}` : 'N/A');
        const cap = m.capacity || `${m.active_mentees || 0} / ${m.max_mentees || 3}`;

        let rx = margin;
        const vals = [
          { text: String(mid), align: 'left', bold: false },
          { text: String(mname), align: 'left', bold: true },
          { text: String(mdept), align: 'left', bold: false },
          { text: String(batchExp), align: 'center', bold: false },
          { text: String(cap), align: 'center', bold: true, color: '#2E7D32' }
        ];

        vals.forEach((v, vIdx) => {
          const cw = cols[vIdx].w;
          const tx = v.align === 'left' ? rx + 8 : rx;
          const tw = v.align === 'left' ? cw - 12 : cw;
          if (v.bold) doc.font('Helvetica-Bold');
          else doc.font('Helvetica');
          if (v.color) doc.fillColor(v.color);
          else doc.fillColor(charcoal);
          doc.text(v.text, tx, currentY + 5, { width: tw, align: v.align });
          rx += cw;
        });

        currentY += 20;
      });

      // Page Footers
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.rect(margin, 555, contentWidth, 0.5).fill(cardBorder);
        doc.fontSize(8)
           .fillColor(grey)
           .font('Helvetica')
           .text(
             `Page ${i + 1} of ${range.count} • G. Pulla Reddy Engineering College (Autonomous), Kurnool — Official Alumni Directory`,
             margin,
             562,
             { align: 'center', width: contentWidth }
           );
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
