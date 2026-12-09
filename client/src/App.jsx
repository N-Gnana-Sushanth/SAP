import React, { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import DemoAccountSwitcher from './components/common/DemoAccountSwitcher';
import ProtectedRoute from './components/common/ProtectedRoute';

// Public Pages
import Home from './pages/public/Home';
import HowItWorks from './pages/public/HowItWorks';
import FindMentor from './pages/public/FindMentor';
import BecomeMentor from './pages/public/BecomeMentor';
import Events from './pages/public/Events';
import SuccessStories from './pages/public/SuccessStories';
import Resources from './pages/public/Resources';
import Contact from './pages/public/Contact';
import Privacy from './pages/public/Privacy';
import Login from './pages/public/Login';
import RegisterStudent from './pages/public/RegisterStudent';
import RegisterMentor from './pages/public/RegisterMentor';
import RegisterFaculty from './pages/public/RegisterFaculty';
import ForgotPassword from './pages/public/ForgotPassword';
import ResetPassword from './pages/public/ResetPassword';

// Authenticated Portals
import StudentPortal from './pages/student/StudentPortal';
import MentorPortal from './pages/mentor/MentorPortal';
import AdminPortal from './pages/admin/AdminPortal';
import FacultyPortal from './pages/faculty/FacultyPortal';

export default function App() {
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const location = useLocation();
  const isPortal = location.pathname.startsWith('/portal');

  return (
    <div className="min-h-screen flex flex-col bg-platinum-200 text-charcoal font-sans antialiased">
      {/* College Navigation Bar (Full header on public pages, dedicated header on authenticated portals) */}
      <Navbar onOpenDemoModal={() => setDemoModalOpen(true)} />

      {/* Main Content Area */}
      <main className="flex-1">
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<Home />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/find-mentor" element={<FindMentor />} />
          <Route path="/become-mentor" element={<BecomeMentor />} />
          <Route path="/events" element={<Events />} />
          <Route path="/success-stories" element={<SuccessStories />} />
          <Route
            path="/resources"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <Resources />
              </ProtectedRoute>
            }
          />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/login" element={<Login onOpenDemoModal={() => setDemoModalOpen(true)} />} />
          <Route path="/register/student" element={<RegisterStudent />} />
          <Route path="/register/mentor" element={<RegisterMentor />} />
          <Route path="/register/faculty" element={<RegisterFaculty />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Authenticated Portals with Role-Based Access Control */}
          <Route
            path="/portal/student"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentPortal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal/mentor"
            element={
              <ProtectedRoute allowedRoles={['mentor']}>
                <MentorPortal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal/faculty"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <FacultyPortal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPortal />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* College Footer — Rendered on public pages only, excluded from authenticated portals */}
      {!isPortal && <Footer />}

      {/* Instant Demo Account Switcher Modal (Available on any screen) */}
      <DemoAccountSwitcher
        isOpen={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
      />
    </div>
  );
}
