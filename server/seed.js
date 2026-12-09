import { db, initDatabase, logAudit, createNotification } from './db.js';
import { hashPassword } from './auth.js';

export function runSeed() {
  initDatabase();

  const countRow = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get();
  if (countRow && countRow.count > 0) {
    console.log('Database already initialized. Checking counts...');
    seedFacultyAccounts();
    return;
  }

  console.log('Seeding initial data for Alumni Mentoring Program...');

  const defaultPassword = process.env.DEMO_USER_PASSWORD || 'Mentoring@2024';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@College2024';
  const hashedUserPass = hashPassword(defaultPassword);
  const hashedAdminPass = hashPassword(adminPassword);

  // 1. Create Exactly 1 Administrator Account
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, status)
    VALUES (?, ?, ?, ?, ?)
  `);

  const adminResult = insertUser.run(
    'College Program Administrator',
    'admin@college.edu',
    hashedAdminPass,
    'admin',
    'active'
  );
  const adminId = adminResult.lastInsertRowid;

  logAudit(adminId, 'SYSTEM_INIT', 'system', adminId, 'Initialized college alumni mentoring database with administrative credentials.');

  // 2. Create 10 Alumni Mentors
  const mentorsData = [
    {
      name: 'Demo Mentor 1 (Dr. Arvind Sharma)',
      email: 'mentor1@college.edu',
      alumni_id: 'ALM-2014-042',
      graduation_year: 2014,
      department: 'Computer Science & Engineering',
      company: 'Google Cloud',
      job_role: 'Staff Software Architect',
      industry: 'Cloud Computing & Distributed Systems',
      years_of_experience: 10,
      areas_of_expertise: 'System Design, Cloud Architecture, Scalability, Algorithms',
      preferred_mentoring_topics: 'System Design, Career Planning, Interview Prep',
      preferred_student_department: 'Computer Science & Engineering',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid',
      max_mentees: 3,
      availability_schedule: 'Saturdays 10:00 AM - 1:00 PM',
      meeting_link: 'https://meet.google.com/alm-sharma-mentoring',
      bio: 'B.Tech in CSE (2014 batch). 10+ years architecting multi-region cloud backends at Google. Passionate about empowering engineering undergraduates with real-world architectural principles.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 2 (Priya Venkat)',
      email: 'mentor2@college.edu',
      alumni_id: 'ALM-2016-118',
      graduation_year: 2016,
      department: 'Data Science & AI',
      company: 'Microsoft AI Research',
      job_role: 'Lead Applied Data Scientist',
      industry: 'Artificial Intelligence & Machine Learning',
      years_of_experience: 8,
      areas_of_expertise: 'Machine Learning, NLP, Python, Deep Learning, MLOps',
      preferred_mentoring_topics: 'AI/ML Careers, Research Papers, Technical Skills',
      preferred_student_department: 'Data Science & AI',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online',
      max_mentees: 3,
      availability_schedule: 'Sundays 2:00 PM - 5:00 PM',
      meeting_link: 'https://teams.microsoft.com/meet/priya-venkat-mentorship',
      bio: 'Alumna batch 2016. Published researcher at CVPR and NeurIPS. Guiding students transitioning into cutting-edge Machine Learning and Large Language Model applications.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 3 (Rohan Nair)',
      email: 'mentor3@college.edu',
      alumni_id: 'ALM-2015-089',
      graduation_year: 2015,
      department: 'Electronics & Communication',
      company: 'Qualcomm Technologies',
      job_role: 'Senior Hardware Systems Engineer',
      industry: 'Semiconductors & Embedded Systems',
      years_of_experience: 9,
      areas_of_expertise: 'VLSI Design, Embedded C, SoC Verification, FPGA',
      preferred_mentoring_topics: 'Core Engineering, Semiconductor Industry, Internships',
      preferred_student_department: 'Electronics & Communication',
      preferred_student_year: '2nd Year, 3rd Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid',
      max_mentees: 3,
      availability_schedule: 'Fridays 6:00 PM - 8:00 PM',
      meeting_link: 'https://meet.google.com/alm-rohan-hardware',
      bio: 'ECE 2015 graduate. Specializes in 5G baseband silicon verification at Qualcomm. Eager to bridge the gap between academic electronics and industry silicon engineering.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 4 (Ananya Roy)',
      email: 'mentor4@college.edu',
      alumni_id: 'ALM-2017-024',
      graduation_year: 2017,
      department: 'Information Technology',
      company: 'Atlassian',
      job_role: 'Principal Product Manager',
      industry: 'Product Management & SaaS',
      years_of_experience: 7,
      areas_of_expertise: 'Product Strategy, User Research, Roadmapping, Agile',
      preferred_mentoring_topics: 'Product Management Transition, Resume and Interviews',
      preferred_student_department: 'Information Technology',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online',
      max_mentees: 3,
      availability_schedule: 'Saturdays 3:00 PM - 6:00 PM',
      meeting_link: 'https://meet.google.com/alm-ananya-pm',
      bio: 'IT 2017 alumna. Led high-growth enterprise collaboration products. Mentors students looking to combine engineering fundamentals with product empathy.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 5 (Vikramaditya Rathore)',
      email: 'mentor5@college.edu',
      alumni_id: 'ALM-2013-055',
      graduation_year: 2013,
      department: 'Mechanical Engineering',
      company: 'Tesla Motors',
      job_role: 'Senior Powertrain Design Engineer',
      industry: 'Automotive & Clean Energy',
      years_of_experience: 11,
      areas_of_expertise: 'CAD/FEA, Thermal Simulation, Electric Vehicles, Material Science',
      preferred_mentoring_topics: 'EV Technology, Higher Studies Abroad, Core Internships',
      preferred_student_department: 'Mechanical Engineering',
      preferred_student_year: 'All Years',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online',
      max_mentees: 3,
      availability_schedule: 'Sundays 9:00 AM - 12:00 PM',
      meeting_link: 'https://meet.google.com/alm-vikram-ev',
      bio: 'Mechanical 2013 alumnus. MS from RWTH Aachen. Working on next-gen structural battery packs. Loves guiding core engineers aiming for advanced degrees or R&D.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 6 (Sneha Kulkarni)',
      email: 'mentor6@college.edu',
      alumni_id: 'ALM-2018-092',
      graduation_year: 2018,
      department: 'Computer Science & Engineering',
      company: 'Stripe',
      job_role: 'Staff Security Engineer',
      industry: 'Fintech & Cybersecurity',
      years_of_experience: 6,
      areas_of_expertise: 'AppSec, Cryptography, Penetration Testing, Cloud Security',
      preferred_mentoring_topics: 'Cybersecurity, Open Source, Technical Skills',
      preferred_student_department: 'Computer Science & Engineering',
      preferred_student_year: '2nd Year, 3rd Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid',
      max_mentees: 3,
      availability_schedule: 'Wednesdays 6:30 PM - 8:30 PM',
      meeting_link: 'https://meet.google.com/alm-sneha-security',
      bio: 'CSE 2018. Top-ranked CTF competitor and payment infrastructure security engineer. Mentors students who want to break into defensive and offensive cybersecurity.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 7 (Karthik Ramaswamy)',
      email: 'mentor7@college.edu',
      alumni_id: 'ALM-2015-130',
      graduation_year: 2015,
      department: 'Civil Engineering',
      company: 'Larsen & Toubro',
      job_role: 'Deputy Project Manager - Infrastructure',
      industry: 'Infrastructure & Smart Cities',
      years_of_experience: 9,
      areas_of_expertise: 'BIM, Project Scheduling, Sustainable Infrastructure, Structural Analysis',
      preferred_mentoring_topics: 'Core Civil Careers, Public Sector & Private Construction',
      preferred_student_department: 'Civil Engineering',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'In-Person',
      max_mentees: 3,
      availability_schedule: 'Saturdays 4:00 PM - 7:00 PM',
      meeting_link: 'https://meet.google.com/alm-karthik-civil',
      bio: 'Civil 2015 batch. Overseeing smart metro transit corridors. Mentors students eager to apply digital twin and green building concepts in heavy civil projects.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 8 (Neha Banerjee)',
      email: 'mentor8@college.edu',
      alumni_id: 'ALM-2019-011',
      graduation_year: 2019,
      department: 'Biotechnology & Bioengineering',
      company: 'Biocon Biologics',
      job_role: 'Senior Bioprocess Scientist',
      industry: 'Biopharmaceuticals & Genomics',
      years_of_experience: 5,
      areas_of_expertise: 'Bioprocess Engineering, Bioinformatics, Drug Discovery, Molecular Biology',
      preferred_mentoring_topics: 'Biotech Careers, Research Lab Experience, Higher Studies',
      preferred_student_department: 'Biotechnology & Bioengineering',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online',
      max_mentees: 3,
      availability_schedule: 'Saturdays 11:00 AM - 1:00 PM',
      meeting_link: 'https://meet.google.com/alm-neha-biotech',
      bio: 'Biotech 2019. Research leader in monoclonal antibody cell line optimization. Passionate about empowering biotech undergrads to secure industry internships and fellowship grants.',
      approval_status: 'approved'
    },
    {
      name: 'Demo Mentor 9 (Deepak Chawla - Pending Review)',
      email: 'mentor9@college.edu',
      alumni_id: 'ALM-2020-077',
      graduation_year: 2020,
      department: 'Computer Science & Engineering',
      company: 'FinTech Innovations Inc.',
      job_role: 'Senior Backend Engineer',
      industry: 'FinTech & Blockchain',
      years_of_experience: 4,
      areas_of_expertise: 'Go, Microservices, Kafka, Redis, Distributed Ledgers',
      preferred_mentoring_topics: 'Backend Engineering, System Scalability',
      preferred_student_department: 'Computer Science & Engineering',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online',
      max_mentees: 3,
      availability_schedule: 'Thursdays 7:00 PM - 9:00 PM',
      meeting_link: 'https://meet.google.com/alm-deepak-fintech',
      bio: 'CSE 2020 graduate. High-frequency payment gateways specialist. Newly registered mentor awaiting administrative profile review.',
      approval_status: 'pending' // Demonstrates admin pending approval queue!
    },
    {
      name: 'Demo Mentor 10 (Siddharth Menon - Pending Review)',
      email: 'mentor10@college.edu',
      alumni_id: 'ALM-2016-149',
      graduation_year: 2016,
      department: 'Electrical & Electronics',
      company: 'ABB Energy Solutions',
      job_role: 'Grid Automation Lead Specialist',
      industry: 'Smart Grids & Power Electronics',
      years_of_experience: 8,
      areas_of_expertise: 'Power Systems, SCADA, Renewable Integration, IoT',
      preferred_mentoring_topics: 'Energy Transition, Core Electrical, Certifications',
      preferred_student_department: 'Electrical & Electronics',
      preferred_student_year: '3rd Year, 4th Year',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid',
      max_mentees: 3,
      availability_schedule: 'Sundays 11:00 AM - 2:00 PM',
      meeting_link: 'https://meet.google.com/alm-siddharth-grid',
      bio: 'EEE 2016 alumnus. Working on micro-grid stabilization. Newly registered mentor awaiting administrative profile review.',
      approval_status: 'pending' // Demonstrates admin pending approval queue!
    }
  ];

  const mentorUserIds = [];
  const insertMentorProfile = db.prepare(`
    INSERT INTO mentor_profiles (
      user_id, alumni_id, graduation_year, department, company, job_role, industry,
      years_of_experience, areas_of_expertise, preferred_mentoring_topics,
      preferred_student_department, preferred_student_year, preferred_language,
      preferred_meeting_mode, max_mentees, availability_schedule, meeting_link,
      bio, approval_status, approved_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?
    )
  `);

  for (const m of mentorsData) {
    const userRes = insertUser.run(
      m.name,
      m.email,
      hashedUserPass,
      'mentor',
      m.approval_status === 'approved' ? 'active' : 'pending'
    );
    const uId = userRes.lastInsertRowid;
    mentorUserIds.push(uId);

    insertMentorProfile.run(
      uId,
      m.alumni_id,
      m.graduation_year,
      m.department,
      m.company,
      m.job_role,
      m.industry,
      m.years_of_experience,
      m.areas_of_expertise,
      m.preferred_mentoring_topics,
      m.preferred_student_department,
      m.preferred_student_year,
      m.preferred_language,
      m.preferred_meeting_mode,
      m.max_mentees,
      m.availability_schedule,
      m.meeting_link,
      m.bio,
      m.approval_status,
      m.approval_status === 'approved' ? new Date().toISOString() : null
    );

    createNotification(
      uId,
      'Welcome to the Alumni Mentoring Program',
      m.approval_status === 'approved'
        ? 'Your mentor profile has been verified and approved by the college administrator.'
        : 'Your mentor registration has been submitted and is currently awaiting administrator review.',
      'system'
    );
  }

  // 3. Create 10 Student Accounts
  const studentsData = [
    {
      name: 'Demo Student 1 (Aditi Gupta)',
      email: 'student1@college.edu',
      student_id: 'STU-2022-001',
      department: 'Computer Science & Engineering',
      academic_year: '3rd Year',
      phone: '+91 98765 43210',
      career_interests: 'Cloud Computing, Distributed Systems, Software Architecture',
      skills_to_develop: 'Distributed Caching, System Design, Golang',
      mentoring_goals: 'Prepare for top-tier software engineering summer internships and crack system design interviews.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid'
    },
    {
      name: 'Demo Student 2 (Varun Mehra)',
      email: 'student2@college.edu',
      student_id: 'STU-2022-002',
      department: 'Computer Science & Engineering',
      academic_year: '3rd Year',
      phone: '+91 98765 43211',
      career_interests: 'Backend Development, Microservices, Cloud Infrastructure',
      skills_to_develop: 'Docker, Kubernetes, REST APIs, PostgreSQL optimization',
      mentoring_goals: 'Build a production-grade open-source portfolio project and learn enterprise architecture patterns.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid'
    },
    {
      name: 'Demo Student 3 (Sanya Malhotra)',
      email: 'student3@college.edu',
      student_id: 'STU-2021-003',
      department: 'Computer Science & Engineering',
      academic_year: '4th Year',
      phone: '+91 98765 43212',
      career_interests: 'Full Stack Engineering, Scalable Web Applications',
      skills_to_develop: 'Advanced React, TypeScript, Cloud Deployment, CI/CD',
      mentoring_goals: 'Targeting campus placement offers in product development firms.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online'
    },
    {
      name: 'Demo Student 4 (Karan Kapoor)',
      email: 'student4@college.edu',
      student_id: 'STU-2022-004',
      department: 'Data Science & AI',
      academic_year: '3rd Year',
      phone: '+91 98765 43213',
      career_interests: 'Machine Learning, Computer Vision, MLOps',
      skills_to_develop: 'PyTorch, Model Deployment, Feature Engineering, Docker',
      mentoring_goals: 'Publish a peer-reviewed research paper and apply for AI research lab internships.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online'
    },
    {
      name: 'Demo Student 5 (Ritika Das)',
      email: 'student5@college.edu',
      student_id: 'STU-2023-005',
      department: 'Data Science & AI',
      academic_year: '2nd Year',
      phone: '+91 98765 43214',
      career_interests: 'Natural Language Processing, LLMs, Data Analytics',
      skills_to_develop: 'HuggingFace, Prompt Engineering, SQL, Statistics',
      mentoring_goals: 'Understand real-world data science project workflows and transition from coursework to industry problems.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online'
    },
    {
      name: 'Demo Student 6 (Nikhil Joshi)',
      email: 'student6@college.edu',
      student_id: 'STU-2022-006',
      department: 'Electronics & Communication',
      academic_year: '3rd Year',
      phone: '+91 98765 43215',
      career_interests: 'VLSI Design, Semiconductor Industry, Embedded Systems',
      skills_to_develop: 'Verilog, SystemVerilog, FPGA Synthesis, Static Timing Analysis',
      mentoring_goals: 'Secure a semiconductor R&D internship at leading chip manufacturers.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid'
    },
    {
      name: 'Demo Student 7 (Meera Nair)',
      email: 'student7@college.edu',
      student_id: 'STU-2023-007',
      department: 'Electronics & Communication',
      academic_year: '2nd Year',
      phone: '+91 98765 43216',
      career_interests: 'Embedded IoT, Robotics, Circuit Simulation',
      skills_to_develop: 'Embedded C, ARM Cortex, PCB Layout, RTOS',
      mentoring_goals: 'Build an automated IoT hardware prototype and explore embedded firmware careers.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Hybrid'
    },
    {
      name: 'Demo Student 8 (Arjun Singhania)',
      email: 'student8@college.edu',
      student_id: 'STU-2021-008',
      department: 'Information Technology',
      academic_year: '4th Year',
      phone: '+91 98765 43217',
      career_interests: 'Associate Product Management, Technical Consulting, SaaS',
      skills_to_develop: 'Product Metrics, PRD Writing, A/B Testing, User Journeys',
      mentoring_goals: 'Successfully interview for APM cohorts and build product teardown case studies.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online'
    },
    {
      name: 'Demo Student 9 (Tanvi Desai - Unassigned)',
      email: 'student9@college.edu',
      student_id: 'STU-2022-009',
      department: 'Mechanical Engineering',
      academic_year: '3rd Year',
      phone: '+91 98765 43218',
      career_interests: 'Electric Vehicles, Powertrain Dynamics, Renewable Energy',
      skills_to_develop: 'ANSYS Fluent, SolidWorks, Battery Thermal Modeling',
      mentoring_goals: 'Explore higher education opportunities in European universities and electric mobility startups.',
      preferred_language: 'English',
      preferred_meeting_mode: 'Online'
    },
    {
      name: 'Demo Student 10 (Farhan Siddiqui - Unassigned)',
      email: 'student10@college.edu',
      student_id: 'STU-2022-010',
      department: 'Civil Engineering',
      academic_year: '3rd Year',
      phone: '+91 98765 43219',
      career_interests: 'Structural Engineering, Sustainable Urban Planning, BIM',
      skills_to_develop: 'Revit, ETABS, Project Primavera, Geotechnical Analysis',
      mentoring_goals: 'Gain real-world insights into mega-infrastructure projects and smart city planning.',
      preferred_language: 'English',
      preferred_meeting_mode: 'In-Person'
    }
  ];

  const studentUserIds = [];
  const insertStudentProfile = db.prepare(`
    INSERT INTO student_profiles (
      user_id, student_id, department, academic_year, phone,
      career_interests, skills_to_develop, mentoring_goals,
      preferred_language, preferred_meeting_mode, guidelines_accepted
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, 1
    )
  `);

  for (const s of studentsData) {
    const userRes = insertUser.run(s.name, s.email, hashedUserPass, 'student', 'active');
    const uId = userRes.lastInsertRowid;
    studentUserIds.push(uId);

    insertStudentProfile.run(
      uId,
      s.student_id,
      s.department,
      s.academic_year,
      s.phone,
      s.career_interests,
      s.skills_to_develop,
      s.mentoring_goals,
      s.preferred_language,
      s.preferred_meeting_mode
    );

    createNotification(
      uId,
      'Welcome to Heritage College Alumni Mentoring',
      'Your student account has been registered. The coordinator matches you with a verified alumni mentor according to your academic department and career goals.',
      'system'
    );
  }

  // 4. Mentor Assignments (Adheres strictly to the 2-3 student limit per mentor)
  // Mentor 1 (Dr. Arvind Sharma) -> Students 1, 2, 3 (Capacity: 3/3 FULL)
  // Mentor 2 (Priya Venkat)      -> Students 4, 5    (Capacity: 2/3 ACTIVE)
  // Mentor 3 (Rohan Nair)        -> Students 6, 7    (Capacity: 2/3 ACTIVE)
  // Mentor 4 (Ananya Roy)        -> Student 8        (Capacity: 1/3 ACTIVE)
  // Students 9 and 10 remain UNASSIGNED for live admin matching demonstration!

  const insertAssignment = db.prepare(`
    INSERT INTO mentor_assignments (student_id, mentor_id, assigned_by, status, notes)
    VALUES (?, ?, ?, 'active', ?)
  `);

  const initialAssignments = [
    { studentIdx: 0, mentorIdx: 0, note: 'Matched on Computer Science department and Systems Architecture interests.' },
    { studentIdx: 1, mentorIdx: 0, note: 'Matched on Cloud & Backend Engineering focus.' },
    { studentIdx: 2, mentorIdx: 0, note: 'Matched on Senior Year Placement preparation and Full-Stack scalable systems.' },
    { studentIdx: 3, mentorIdx: 1, note: 'Matched on Machine Learning, CVPR research, and MLOps goals.' },
    { studentIdx: 4, mentorIdx: 1, note: 'Matched on Data Science fundamentals and NLP career guidance.' },
    { studentIdx: 5, mentorIdx: 2, note: 'Matched on Electronics & Communication, Semiconductor VLSI focus.' },
    { studentIdx: 6, mentorIdx: 2, note: 'Matched on ECE department, Embedded Systems, and Circuit Design.' },
    { studentIdx: 7, mentorIdx: 3, note: 'Matched on IT department and Associate Product Management career pathway.' }
  ];

  for (const assign of initialAssignments) {
    const sId = studentUserIds[assign.studentIdx];
    const mId = mentorUserIds[assign.mentorIdx];
    insertAssignment.run(sId, mId, adminId, assign.note);

    logAudit(adminId, 'MENTOR_ASSIGNMENT', 'assignment', sId, `Assigned student #${sId} to alumni mentor #${mId}. Reason: ${assign.note}`);

    createNotification(sId, 'Alumni Mentor Assigned!', 'The program coordinator has assigned your primary alumni mentor. Visit your portal to view their professional profile and schedule your first session.', 'success');
    createNotification(mId, 'New Student Mentee Assigned', 'A new mentee has been matched to you based on your expertise and department preferences.', 'info');
  }

  // 5. Seed Realistic Mentoring Sessions (Upcoming & Completed)
  const insertSession = db.prepare(`
    INSERT INTO mentoring_sessions (
      student_id, mentor_id, session_date, start_time, end_time,
      meeting_mode, meeting_link, session_topic, agenda, status,
      mentor_notes, action_items
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?
    )
  `);

  // Upcoming session for Student 1 with Mentor 1
  const session1Res = insertSession.run(
    studentUserIds[0],
    mentorUserIds[0],
    '2026-10-28',
    '10:30 AM',
    '11:30 AM',
    'Online',
    'https://meet.google.com/alm-sharma-mentoring',
    'System Design Fundamentals & Distributed Cache Architectures',
    'Reviewing caching patterns (Redis vs Memcached), consistent hashing, and high-level design walkthrough for a photo sharing app.',
    'Accepted',
    null,
    null
  );

  // Completed session for Student 1 with Mentor 1
  const session2Res = insertSession.run(
    studentUserIds[0],
    mentorUserIds[0],
    '2026-10-14',
    '10:00 AM',
    '11:00 AM',
    'Online',
    'https://meet.google.com/alm-sharma-mentoring',
    'Introductory Alignment & Resume Review for Internships',
    'Discussed candidate strengths, identified resume gaps in open-source projects, set milestone targets for semester 5.',
    'Completed',
    'Student demonstrates solid grasp of data structures. Needs more practical exposure to high-concurrency systems and API design.',
    '1. Refactor GitHub portfolio project to include Docker setup.\n2. Read Designing Data-Intensive Applications Chapter 2.'
  );

  // Student 1 Feedback on Completed Session
  db.prepare(`
    INSERT INTO session_feedback (session_id, student_id, mentor_id, rating, feedback_text, key_takeaways)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    session2Res.lastInsertRowid,
    studentUserIds[0],
    mentorUserIds[0],
    5,
    'Dr. Sharma provided phenomenal, actionable insights into how enterprise engineering teams evaluate candidates. The resume feedback was transformative!',
    'Focus on depth over breadth; quantify impact on past projects; understand database indexing deeply.'
  );

  // Pending requested session for Student 4 with Mentor 2
  insertSession.run(
    studentUserIds[3],
    mentorUserIds[1],
    '2026-10-30',
    '03:00 PM',
    '04:00 PM',
    'Online',
    'https://teams.microsoft.com/meet/priya-venkat-mentorship',
    'Reviewing Draft for CVPR Student Workshop Paper',
    'Evaluating experimental validation metrics and benchmark baselines for semantic segmentation on edge devices.',
    'Requested',
    null,
    null
  );

  // 6. Seed Student Goals
  const insertGoal = db.prepare(`
    INSERT INTO mentoring_goals (student_id, title, category, target_date, progress_percentage, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertGoal.run(studentUserIds[0], 'Complete System Design Blueprint for Scalable API', 'Technical Skills', '2026-11-15', 65, 'In Progress');
  insertGoal.run(studentUserIds[0], 'Revamp Technical Resume with Quantified Impact', 'Resume & Interviews', '2026-10-20', 100, 'Completed');
  insertGoal.run(studentUserIds[0], 'Solve 50 LeetCode Medium Concurrency & Tree Problems', 'Technical Skills', '2026-12-01', 40, 'In Progress');
  insertGoal.run(studentUserIds[3], 'Finalize PyTorch Benchmark Scripts for Research Paper', 'Technical Skills', '2026-11-10', 80, 'In Progress');

  // 7. Seed Official College Events
  const insertEvent = db.prepare(`
    INSERT INTO events (title, description, date, time, location, speaker, speaker_role, category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertEvent.run(
    'Alumni Leadership Keynote: Engineering the Future of Cloud & AI',
    'Join our distinguished alumni panel discussing technological inflection points, how college foundations translate to Silicon Valley engineering, and navigating early-career choices.',
    '2026-11-05',
    '04:00 PM - 06:00 PM',
    'Auditorium B & Live Stream',
    'Dr. Arvind Sharma & Priya Venkat',
    'Staff Architect at Google & Lead Scientist at Microsoft AI',
    'Keynote'
  );

  insertEvent.run(
    'College Resume Masterclass & Mock Technical Interviews',
    'Interactive workshop where alumni recruiters break down technical resumes, conduct live mock interviews, and share real evaluation rubrics.',
    '2026-11-12',
    '02:00 PM - 05:00 PM',
    'Campus Innovation Center, Room 204',
    'Ananya Roy & Sneha Kulkarni',
    'Principal PM at Atlassian & Staff Security Engineer at Stripe',
    'Workshop'
  );

  insertEvent.run(
    'Semiconductor & Core Engineering Career Transitions',
    'An in-depth session for ECE, Mechanical, and Civil engineering students exploring core industry careers, higher education abroad, and specialized R&D pathways.',
    '2026-11-19',
    '05:00 PM - 07:00 PM',
    'Seminar Hall 1',
    'Rohan Nair & Vikramaditya Rathore',
    'Qualcomm Technologies & Tesla Powertrain Lead',
    'Panel Discussion'
  );

  // 8. Seed Official College Mentoring Resources
  const insertResource = db.prepare(`
    INSERT INTO resources (title, category, description, url, shared_by_user_id, is_college_official)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  insertResource.run(
    'Official College Alumni Mentoring Handbook (2026 Edition)',
    'Guidelines',
    'Comprehensive handbook detailing mentee obligations, etiquette, goal setting templates, and safety protocols.',
    'https://college.edu/mentoring/handbook.pdf',
    adminId
  );

  insertResource.run(
    'Engineering Resume Template & Action Verb Guide',
    'Career Planning',
    'Standardized college template formatted for Applicant Tracking Systems (ATS) and product-based hiring standards.',
    'https://college.edu/mentoring/resume-template-2026.docx',
    adminId
  );

  insertResource.run(
    'System Design & Distributed Systems Reading List',
    'Technical Skills',
    'Curated collection of whitepapers, architectural case studies, and engineering blog posts recommended by alumni.',
    'https://github.com/college-alumni/system-design-roadmap',
    mentorUserIds[0]
  );

  insertResource.run(
    'Higher Studies Abroad Application Checklist & SOP Framework',
    'Higher Studies',
    'Step-by-step timeline for GRE/TOEFL, professor recommendation letters, statement of purpose drafting, and funding scholarships.',
    'https://college.edu/mentoring/higher-studies-guide.pdf',
    adminId
  );

  // 9. Seed Announcements
  const insertAnnouncement = db.prepare(`
    INSERT INTO announcements (title, content, target_audience, created_by)
    VALUES (?, ?, ?, ?)
  `);

  insertAnnouncement.run(
    'Fall Semester Mentoring Kickoff & Orientation',
    'Welcome to the new academic term! All matched students are encouraged to initiate their first introductory alignment session by the end of this month.',
    'all',
    adminId
  );

  insertAnnouncement.run(
    'Alumni Mentor Availability Updates for Exam Season',
    'Mentors are requested to keep their availability slots updated on the portal in preparation for upcoming mid-term guidance sessions.',
    'mentors',
    adminId
  );

  console.log('Seeding completed successfully!');
  console.log('Summary:');
  console.log(' - 1 Active Administrator (admin@college.edu)');
  console.log(' - 10 Alumni Mentors (mentor1@college.edu to mentor10@college.edu) [8 Approved, 2 Pending]');
  console.log(' - 10 Students (student1@college.edu to student10@college.edu) [8 Assigned adhering to 2-3 limit, 2 Unassigned for live matching]');
}

export function seedFacultyAccounts() {
  const defaultPassword = process.env.DEMO_USER_PASSWORD || 'Mentoring@2024';
  const hashedPass = hashPassword(defaultPassword);

  const facultyData = [
    {
      name: 'Prof. K. Ramakrishna',
      email: 'faculty1@college.edu',
      personal_email: 'ramakrishna.k@gmail.com',
      employee_id: 'GPREC-FAC-014',
      department: 'Computer Science & Engineering',
      designation: 'Associate Professor & Mentoring Coordinator',
      phone: '+91 94401 23456',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors',
        'approve_student_records',
        'view_department_reports',
        'export_department_reports'
      ]
    },
    {
      name: 'Dr. M. Sunitha',
      email: 'faculty2@college.edu',
      personal_email: 'sunitha.m@gmail.com',
      employee_id: 'GPREC-FAC-008',
      department: 'Data Science & AI',
      designation: 'Professor & Head of Department',
      phone: '+91 94402 34567',
      permissions: [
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
      ]
    },
    {
      name: 'Prof. B. Suresh Kumar',
      email: 'faculty3@college.edu',
      personal_email: 'suresh.kumar.b@gmail.com',
      employee_id: 'GPREC-FAC-029',
      department: 'Electronics & Communication',
      designation: 'Assistant Professor',
      phone: '+91 94403 45678',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors'
      ]
    },
    {
      name: 'Faculty Demo 04',
      email: 'faculty4@college.edu',
      personal_email: 'faculty.demo04@college.edu',
      employee_id: 'GPREC-FAC-031',
      department: 'Information Technology',
      designation: 'Associate Professor & Department Coordinator',
      phone: '+91 94404 56789',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors',
        'approve_student_records',
        'view_department_reports',
        'export_department_reports'
      ]
    },
    {
      name: 'Faculty Demo 05',
      email: 'faculty5@college.edu',
      personal_email: 'faculty.demo05@college.edu',
      employee_id: 'GPREC-FAC-042',
      department: 'Mechanical Engineering',
      designation: 'Professor & Mentoring Coordinator',
      phone: '+91 94405 67890',
      permissions: [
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
      ]
    },
    {
      name: 'Faculty Demo 06',
      email: 'faculty6@college.edu',
      personal_email: 'faculty.demo06@college.edu',
      employee_id: 'GPREC-FAC-053',
      department: 'Civil Engineering',
      designation: 'Assistant Professor & Department Coordinator',
      phone: '+91 94406 78901',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors',
        'approve_student_records'
      ]
    },
    {
      name: 'Faculty Demo 07',
      email: 'faculty7@college.edu',
      personal_email: 'faculty.demo07@college.edu',
      employee_id: 'GPREC-FAC-064',
      department: 'Biotechnology & Bioengineering',
      designation: 'Associate Professor & Mentoring Coordinator',
      phone: '+91 94407 89012',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors',
        'view_department_reports',
        'export_department_reports'
      ]
    },
    {
      name: 'Faculty Demo 08',
      email: 'faculty8@college.edu',
      personal_email: 'faculty.demo08@college.edu',
      employee_id: 'GPREC-FAC-075',
      department: 'Computer Science & Engineering',
      designation: 'Assistant Professor & Department Coordinator',
      phone: '+91 94408 90123',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors'
      ]
    },
    {
      name: 'Faculty Demo 09',
      email: 'faculty9@college.edu',
      personal_email: 'faculty.demo09@college.edu',
      employee_id: 'GPREC-FAC-086',
      department: 'Electronics & Communication',
      designation: 'Associate Professor & Mentoring Coordinator',
      phone: '+91 94409 01234',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors',
        'approve_student_records',
        'view_department_reports',
        'export_department_reports'
      ]
    },
    {
      name: 'Faculty Demo 10',
      email: 'faculty10@college.edu',
      personal_email: 'faculty.demo10@college.edu',
      employee_id: 'GPREC-FAC-097',
      department: 'Data Science & AI',
      designation: 'Assistant Professor & Department Coordinator',
      phone: '+91 94410 12345',
      permissions: [
        'view_department_records',
        'track_verification_status',
        'report_record_errors',
        'approve_student_records'
      ]
    }
  ];

  for (const f of facultyData) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(f.email);
    if (!existing) {
      const res = db.prepare(`
        INSERT INTO users (name, email, password_hash, role, status, is_email_verified)
        VALUES (?, ?, ?, 'faculty', 'active', 1)
      `).run(f.name, f.email, hashedPass);
      const userId = res.lastInsertRowid;

      db.prepare(`
        INSERT INTO faculty_profiles (
          user_id, employee_id, department, designation, phone, personal_email, approval_status
        ) VALUES (?, ?, ?, ?, ?, ?, 'approved')
      `).run(userId, f.employee_id, f.department, f.designation, f.phone, f.personal_email);

      const permStmt = db.prepare(`
        INSERT OR IGNORE INTO faculty_permissions (faculty_user_id, permission_key)
        VALUES (?, ?)
      `);
      for (const p of f.permissions) {
        permStmt.run(userId, p);
      }
      console.log(`Seeded faculty member: ${f.name} (${f.department}) with ${f.permissions.length} permissions.`);
    }
  }
}

// Run immediately if executed directly
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  runSeed();
}
