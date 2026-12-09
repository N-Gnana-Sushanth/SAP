# GPREC Alumni Mentoring Program - Architecture & Project Structure Guide

## 1. System Overview
The G. Pulla Reddy Engineering College (Autonomous), Kurnool Alumni Mentoring Program is a production-grade full-stack web application connecting students with experienced alumni mentors. The platform features 4 role-based portals (Student, Alumni Mentor, Faculty Coordinator, and Administrator) with independent login sessions, granular authorization, real-time unread notification badges, and automated reporting.

## 2. Directory Structure (CC - REG-PAY Architecture)

```
alumni_mentoring/
├── client/                                 # React 18 + Vite Frontend
│   ├── public/
│   │   └── images/                         # Official campus assets, logos, and banners
│   ├── src/
│   │   ├── assets/                         # Client-side static assets
│   │   ├── components/
│   │   │   ├── common/                     # ProtectedRoute.jsx, DemoAccountSwitcher.jsx
│   │   │   ├── layout/                     # Navbar.jsx, Footer.jsx
│   │   │   ├── forms/                      # AvatarUpload, CalendarDatePicker, TimePickers
│   │   │   └── *.jsx                       # Backward-compatibility test re-export stubs
│   │   ├── pages/
│   │   │   ├── public/                     # 16 Public & Authentication pages
│   │   │   ├── student/                    # StudentPortal.jsx
│   │   │   ├── mentor/                     # MentorPortal.jsx
│   │   │   ├── faculty/                    # FacultyPortal.jsx
│   │   │   ├── admin/                      # AdminPortal.jsx
│   │   │   └── *.jsx                       # Backward-compatibility test re-export stubs
│   │   ├── context/
│   │   │   └── AuthContext.jsx             # Role-based JWT auth & independent session state
│   │   ├── styles/
│   │   │   └── index.css                   # Tailwind CSS styling & collegiate theme
│   │   ├── App.jsx                         # Main router & page layout configuration
│   │   └── main.jsx                        # React root entry point
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
├── server/                                 # Express Backend API
│   ├── routes/                             # adminRoutes, facultyRoutes, studentRoutes,
│   │                                       # mentorRoutes, authRoutes, publicRoutes
│   ├── services/                           # emailService.js, reportingService.js
│   ├── index.js                            # Express app entry & server lifecycle
│   ├── db.js                               # SQLite database queries & connection
│   ├── auth.js                             # Authoritative JWT authentication & authorization
│   ├── mentoring.sqlite                    # Active SQLite database file
│   └── package.json                        # Independent server launch manifest
├── database/                               # Database Resources
│   ├── migrations/                         # DDL documentation for all 41 schema objects
│   ├── seeds/                              # seed.js (idempotent seeder)
│   └── backups/                            # Consolidated historical backup archives
├── docs/                                   # System Documentation
│   ├── ARCHITECTURE.md                     # This structural guide
│   └── API_DOCUMENTATION.md                # Comprehensive REST API reference
├── scratch/                                # Automated regression test suites
└── test_output/                            # Generated PDF/Excel/CSV test outputs
```

## 3. Core Architectural Principles
* **Single Authoritative Auth**: `server/auth.js` governs all password hashing (bcrypt, 8-character minimum), JWT issuance/verification, and role/permission guards.
* **Database Stability**: `server/mentoring.sqlite` is managed via `node:sqlite`. Zero schema modifications during reorganization.
* **Independent Execution**: Both root `npm start` and server-level `npm start` execute seamlessly.
