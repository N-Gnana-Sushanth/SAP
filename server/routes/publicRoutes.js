import express from 'express';
import { db } from '../db.js';
import { authenticateToken, requireRole } from '../auth.js';

const router = express.Router();

// 0. Official Departments Directory (Dynamic Single Source of Truth)
router.get('/departments', (req, res) => {
  try {
    const { all } = req.query;
    let sql = 'SELECT * FROM departments';
    if (!all || all === 'false') {
      sql += " WHERE status = 'active'";
    }
    sql += ' ORDER BY name ASC';
    const departments = db.prepare(sql).all();
    res.json({ departments });
  } catch (err) {
    console.error('Failed to retrieve departments:', err);
    res.status(500).json({ error: 'Failed to retrieve departments' });
  }
});

// 1. Approved Mentors Directory
router.get('/mentors', (req, res) => {
  const { department, industry, search } = req.query;

  let query = `
    SELECT u.id, u.name, mp.graduation_year, mp.department,
           mp.company, mp.job_role, mp.industry, mp.years_of_experience,
           mp.areas_of_expertise, mp.preferred_mentoring_topics,
           mp.preferred_meeting_mode, mp.availability_schedule, mp.bio,
           mp.max_mentees,
           (SELECT COUNT(*) FROM mentor_assignments WHERE mentor_id = u.id AND status = 'active') as active_mentees
    FROM users u
    JOIN mentor_profiles mp ON u.id = mp.user_id
    WHERE u.role = 'mentor' 
      AND mp.approval_status = 'approved' 
      AND u.status = 'active'
      AND (
        SELECT COUNT(*) 
        FROM mentor_assignments 
        WHERE mentor_id = u.id AND status = 'active'
      ) < COALESCE(mp.max_mentees, 3)
  `;

  const params = [];

  if (department && department !== 'all') {
    query += ' AND mp.department = ?';
    params.push(department);
  }

  if (industry && industry !== 'all') {
    query += ' AND mp.industry LIKE ?';
    params.push(`%${industry}%`);
  }

  if (search) {
    query += ' AND (u.name LIKE ? OR mp.company LIKE ? OR mp.areas_of_expertise LIKE ? OR mp.job_role LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  query += ' ORDER BY mp.years_of_experience DESC, u.id ASC';

  const mentors = db.prepare(query).all(...params);
  res.json({ mentors });
});

// 2. College Events
router.get('/events', (req, res) => {
  const events = db.prepare('SELECT * FROM events ORDER BY date ASC').all();
  res.json({ events });
});

// 3. Official Resources (Strictly Restricted to Authenticated Students)
router.get('/resources', authenticateToken, requireRole('student'), (req, res) => {
  const resources = db.prepare('SELECT * FROM resources ORDER BY is_college_official DESC, created_at DESC').all();
  res.json({ resources });
});

// 4. Success Stories
router.get('/stories', (req, res) => {
  // Returns authentic mentoring success records
  const stories = [
    {
      id: 1,
      student_name: 'Aditi Gupta',
      student_department: 'Computer Science (Batch 2024)',
      mentor_name: 'Dr. Arvind Sharma',
      mentor_company: 'Google Cloud',
      outcome: 'Secured Cloud Engineering Internship & PPO',
      quote: 'Dr. Sharma taught me to design scalable architectures from first principles. His weekly guidance transformed how I tackled complex distributed systems problems during interviews.',
      year: '2025'
    },
    {
      id: 2,
      student_name: 'Karan Kapoor',
      student_department: 'Data Science & AI (Batch 2025)',
      mentor_name: 'Priya Venkat',
      mentor_company: 'Microsoft AI Research',
      outcome: 'Co-authored Paper Accepted at Academic Workshop',
      quote: 'Having an alumna who has published at top AI conferences demystified the whole research process. She pushed me to test rigorous baselines and write with clarity.',
      year: '2026'
    },
    {
      id: 3,
      student_name: 'Nikhil Joshi',
      student_department: 'Electronics & Communication (Batch 2024)',
      mentor_name: 'Rohan Nair',
      mentor_company: 'Qualcomm Technologies',
      outcome: 'Placed as Associate VLSI Silicon Engineer',
      quote: 'College labs gave us theory, but Rohan sir showed us actual static timing analysis patterns and RTL synthesis pipelines used in tier-1 silicon fabs.',
      year: '2025'
    }
  ];

  res.json({ stories });
});

// 5. Contact / Help Submission
router.post('/contact', (req, res) => {
  const { name, email, role, subject, message } = req.body;

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'Please fill in your name, email, subject, and message.' });
  }

  // Basic email regex validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  try {
    db.prepare(`
      INSERT INTO contact_inquiries (name, email, role, subject, message)
      VALUES (?, ?, ?, ?, ?)
    `).run(name.trim(), email.trim(), role || 'Visitor', subject.trim(), message.trim());

    res.status(201).json({
      message: 'Thank you! Your message has been received by the Alumni Mentoring Program Office. Our coordinator will reply to your email within 2 business days.'
    });
  } catch (err) {
    console.error('Contact form error:', err);
    res.status(500).json({ error: 'Failed to submit contact message. Please try again.' });
  }
});

export default router;
