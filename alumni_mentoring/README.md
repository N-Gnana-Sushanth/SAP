# Heritage College Alumni Mentoring Program Website

A full-stack collegiate alumni mentoring web application designed strictly according to official college branding, color system, and layout hierarchy.

---

## 🎨 Coordinated Design System

| Colour | Hex Code | Purpose |
|---|---|---|
| **Mocha Brown** | `#8B5E3C` | Navigation headers, primary action buttons, key icons, important section headings |
| **Platinum Silver** | `#E5E4E2` | Overall page backgrounds, secondary cards, dividing borders |
| **Pale Lavender** | `#DCD0FF` | Selected navigation items, highlight cards, progress indicators, status badges |
| **White** | `#FFFFFF` | Main content cards, forms, and reading surfaces |
| **Dark Charcoal** | `#2D2926` | High-contrast main typography |
| **Secondary Grey** | `#625B57` | Supporting text, descriptions, and metadata |

---

## 🏛️ Public Website Pages

Each navigation item in the header is a dedicated working route:

1. **Overview / Home (`/`)**:
   - **Section A: Campus Hero Banner**: High-resolution collegiate campus banner with text overlay: *"Alumni Mentoring Program: Guidance today. Greater opportunities tomorrow."*
   - **Section B: Our Mission**: Card featuring target icon, *"Connecting experience with ambition"*, and official mission text.
   - **Section C: What We Aim to Achieve**: Card featuring star icon and checkmark list of objectives.
   - **Section D: How the Program Works**: Full-width card with 4 horizontally connected steps (Register → Find Your Mentor → Meet and Learn → Track Your Growth).
   - **Section E: Who Can Participate?**: Side-by-side cards for *Alumni Mentors* and *Student Mentees* with registration CTAs.
   - **Section F: Mentoring Areas**: Compact category pills with icons (Career Planning, Technical Skills, Resume & Interviews, Internships, Higher Studies, Entrepreneurship).
   - **Section G: Community Call-to-Action**: Mocha Brown banner *"Build a Stronger Alumni Community"*.
   - **Section H: Official Footer**: Program office details, privacy policy, guidelines, and copyright.
2. **How It Works (`/how-it-works`)**: Four-phase lifecycle explanation and core mentoring etiquette guidelines.
3. **Find a Mentor Directory (`/find-mentor`)**: Searchable and filterable directory of approved alumni mentors with protected contact details.
4. **Become a Mentor (`/become-mentor`)**: Value proposition, time commitments (1–2 hrs/mo, 2–3 mentees max), and eligibility requirements.
5. **Events (`/events`)**: Verified college mentoring workshops, panel discussions, and keynotes.
6. **Success Stories (`/success-stories`)**: Authentic alumni-student mentoring outcomes and quotes.
7. **Resources (`/resources`)**: Curated mentoring handbooks, ATS resume templates, and whitepapers.
8. **Contact & Help (`/contact`)**: Program office details and working inquiry form connected to the database.
9. **Privacy Policy & Guidelines (`/privacy`)**: Data shielding, respectful engagement code of conduct, and administrative compliance.
10. **Login (`/login`)**: Role-based access login with quick demo login switcher.
11. **Student Registration (`/register/student`)**: Multi-field student registration form.
12. **Alumni Mentor Registration (`/register/mentor`)**: Multi-field alumni registration queued for admin review.

---

## 🚪 Three Distinct Portals

### 1. Student Portal (`/portal/student`)
- **Primary Assigned Mentor Card**: Details of assigned alumni mentor (company, role, department, expertise).
- **Pending Assignment Notice**: When unassigned, displays: *"Your mentor assignment is pending. The coordinator will update you once a mentor is assigned."*
- **Session Booking & Management**: Request sessions, specify topic, date, start/end time, meeting mode, and agenda.
- **Goals & Milestones Tracker**: Define milestones and adjust progress (0–100%).
- **Confidential Session Feedback**: Submit 1–5 star ratings and takeaways for completed sessions.
- **Profile Customization**: Update career interests, target skills, and meeting preferences.

### 2. Alumni Mentor Portal (`/portal/mentor`)
- **Verification Status Banner**: Shows whether the account is *Approved* or *Pending Review*.
- **Assigned Mentees (2–3 Students Max)**: Strict privacy boundary — mentors can only view their own assigned mentees.
- **Session Request Management**: Accept or decline mentee session requests with custom notes.
- **Session Completion Logging**: Record meeting notes and follow-up action items.
- **Availability Management**: Set recurring weekly hours and default meeting link.
- **Resource Sharing**: Upload and distribute learning material directly to assigned mentees.

### 3. Administrator Portal (`/portal/admin`)
- **Dynamic Database Metrics**: Zero fake statistics; calculated live from SQLite database records.
- **Pending Mentor Approvals**: Review and approve or reject new alumni registrations with 1 click.
- **Smart Mentor Match Engine**:
  - Unassigned student queue.
  - Compatibility scoring based on department, topic/skill overlap, meeting mode, and language.
  - Enforces mentor capacity (disables assignment if mentor already has 3 active mentees).
- **Pairing Management**: Assign, reassign, or unassign students with full audit history preserved.
- **College-Wide Session Monitoring**: Filter and track sessions across all departments.
- **Announcements & Events**: Broadcast notices and publish campus mentoring events.
- **Administrative Audit Log**: Real-time log of administrative actions.

---

## 👥 Initial Seeded Users & Account Limits

The system is pre-seeded with **21 Initial Accounts**:
- **1 Administrator Account**: `admin@college.edu`
- **10 Alumni Mentors**: `mentor1@college.edu` to `mentor10@college.edu`
  - 8 Approved and active.
  - 2 Pending review (`mentor9@college.edu`, `mentor10@college.edu`) to demonstrate the live approval workflow.
- **10 Student Mentees**: `student1@college.edu` to `student10@college.edu`
  - 8 Assigned to mentors strictly adhering to the 2–3 capacity limit:
    - Mentor 1: 3 mentees (Full capacity 3/3)
    - Mentor 2: 2 mentees (2/3 capacity)
    - Mentor 3: 2 mentees (2/3 capacity)
    - Mentor 4: 1 mentee (1/3 capacity)
  - 2 Unassigned (`student9@college.edu`, `student10@college.edu`) to demonstrate the unassigned queue and matching engine.

> **Password for Demo Users**: `Mentoring@2024`  
> **Password for Admin**: `Admin@College2024`  
> *(You can also use the built-in **Demo Switcher** in the top navigation bar to log in as any of the 21 users with a single click!)*

---

## 🚀 Running Locally

### Prerequisites
- Node.js (v18+)

### Quick Start
```bash
# 1. Install root & server dependencies
npm install

# 2. Install client dependencies
cd client
npm install
npm run build
cd ..

# 3. Start full-stack server (Serves both API and built client)
npm start
```

Open your browser at:
`http://localhost:5000`

For frontend hot-reload development:
```bash
# In client/ directory:
npm run dev
# Runs Vite dev server at http://localhost:5173 with proxy to backend port 5000
```

---

## 🔒 Security & Data Integrity

- Passwords hashed using `bcryptjs`.
- Stateless authentication using JSON Web Tokens (JWT).
- Role-based middleware (`requireRole('admin')`, `requireRole('mentor')`, `requireRole('student')`).
- Database constraints: `idx_student_active_assignment` ensures each student has at most one active primary mentor.
- Mentors cannot view other mentors' mentees or unrelated students.
