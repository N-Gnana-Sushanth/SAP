import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Lock, Mail, GraduationCap, ShieldCheck, ArrowRight, AlertCircle, Sparkles } from 'lucide-react';

export default function Login({ onOpenDemoModal }) {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const user = await login(email, password);
      if (user.role === 'admin') navigate('/portal/admin');
      else if (user.role === 'mentor') navigate('/portal/mentor');
      else if (user.role === 'faculty') navigate('/portal/faculty');
      else navigate('/portal/student');
    } catch (err) {
      setErrorMessage(err.message || 'Login failed. Please check credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemo = async (demoEmail) => {
    try {
      setErrorMessage('');
      setIsSubmitting(true);
      const user = await demoLogin(demoEmail);
      if (user.role === 'admin') navigate('/portal/admin');
      else if (user.role === 'mentor') navigate('/portal/mentor');
      else if (user.role === 'faculty') navigate('/portal/faculty');
      else navigate('/portal/student');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-platinum-200 min-h-screen py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-md w-full space-y-6">
        
        {/* College Header */}
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-mocha-500 text-lavender-300 flex items-center justify-center mx-auto shadow-sm mb-3">
            <GraduationCap className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-charcoal tracking-tight">
            Alumni Mentoring Program
          </h2>
          <p className="text-xs text-secondary-grey mt-1">
            G. Pulla Reddy Engineering College Unified Portal Login
          </p>
        </div>

        {/* Login Card */}
        <div className="college-card p-6 sm:p-8 border border-platinum-300">
          
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">
                College or Registered Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-mutedGrey absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@college.edu"
                  className="w-full text-xs pl-9 pr-3 py-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-charcoal">
                  Account Password
                </label>
                <Link to="/forgot-password" className="text-[11px] text-mocha-600 hover:underline font-semibold">
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-mutedGrey absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full text-xs pl-9 pr-3 py-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs py-2.5 rounded-lg shadow-sm transition disabled:opacity-50"
            >
              {isSubmitting ? 'Authenticating...' : 'Sign In to Portal'}
            </button>
          </form>

          {/* Quick Demo Login Bar for Testing */}
          <div className="mt-6 pt-5 border-t border-platinum-200 space-y-2">
            <div className="flex items-center justify-between text-xs text-mutedGrey mb-1">
              <span className="font-semibold text-charcoal flex items-center space-x-1">
                <Sparkles className="w-3.5 h-3.5 text-mocha-600" />
                <span>Instant Demo Login:</span>
              </span>
              <button
                type="button"
                onClick={onOpenDemoModal}
                className="text-mocha-600 hover:underline font-medium text-[11px]"
              >
                View all accounts →
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickDemo('admin@college.edu')}
                className="text-[11px] bg-platinum-100 hover:bg-mocha-50 text-charcoal hover:text-mocha-700 font-semibold py-1.5 px-1 rounded border border-platinum-300 transition text-center truncate"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('mentor1@college.edu')}
                className="text-[11px] bg-platinum-100 hover:bg-mocha-50 text-charcoal hover:text-mocha-700 font-semibold py-1.5 px-1 rounded border border-platinum-300 transition text-center truncate"
              >
                Mentor 1
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('student1@college.edu')}
                className="text-[11px] bg-platinum-100 hover:bg-mocha-50 text-charcoal hover:text-mocha-700 font-semibold py-1.5 px-1 rounded border border-platinum-300 transition text-center truncate"
              >
                Student 1
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('faculty1@college.edu')}
                className="text-[11px] bg-platinum-100 hover:bg-mocha-50 text-charcoal hover:text-mocha-700 font-semibold py-1.5 px-1 rounded border border-platinum-300 transition text-center truncate"
              >
                Faculty 1
              </button>
            </div>
          </div>

          {/* Registration Links */}
          <div className="mt-6 pt-4 border-t border-platinum-200 text-center text-xs text-secondary-grey space-y-2">
            <p>Don't have an account yet?</p>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-semibold text-mocha-600">
              <Link to="/register/student" className="hover:underline text-lavender-600">
                Register as Student
              </Link>
              <span>•</span>
              <Link to="/register/mentor" className="hover:underline text-mocha-600">
                Apply as Mentor
              </Link>
              <span>•</span>
              <Link to="/register/faculty" className="hover:underline text-mocha-800">
                Register as Faculty
              </Link>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
