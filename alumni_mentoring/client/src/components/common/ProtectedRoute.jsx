import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-platinum-200 flex items-center justify-center">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-mutedGrey font-medium">Verifying authorization...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to their own role portal
    if (user.role === 'admin') return <Navigate to="/portal/admin" replace />;
    if (user.role === 'faculty') return <Navigate to="/portal/faculty" replace />;
    if (user.role === 'mentor') return <Navigate to="/portal/mentor" replace />;
    return <Navigate to="/portal/student" replace />;
  }

  return children;
}
