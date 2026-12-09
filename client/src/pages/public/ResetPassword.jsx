import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Lock, CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { apiUrl } from '../../config/api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const queryToken = searchParams.get('token');
    if (queryToken) setToken(queryToken);
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token || !password) return;

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch(apiUrl('/api/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: token.trim(),
          new_password: password,
          confirm_password: confirmPassword
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed.');

      setSuccess(true);
    } catch (err) {
      setError(err.message || 'An error occurred during password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-platinum-100">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-2xl shadow-lg border border-platinum-300">
        
        <div className="text-center space-y-2">
          <div className="inline-flex p-3 bg-lavender-200 text-mocha-900 rounded-xl">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-charcoal">Set New Password</h2>
          <p className="text-xs text-secondary-grey max-w-xs mx-auto">
            Create a secure password for your college mentoring program account.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!token && !success && (
          <div className="p-3 bg-lavender-50 border border-lavender-200 rounded-lg text-xs text-mocha-900 text-center space-y-2">
            <p>Looking to reset your password using a 6-digit email code?</p>
            <Link
              to="/forgot-password"
              className="inline-block py-1.5 px-3 bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg text-xs transition"
            >
              Request 6-Digit Verification Code &rarr;
            </Link>
          </div>
        )}

        {success ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 text-emerald-800 text-xs rounded-xl border border-emerald-200 space-y-2 text-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
              <div className="font-bold text-emerald-900 text-sm">Password Reset Successful</div>
              <p>Your new password has been verified and updated in the system.</p>
            </div>

            <button
              onClick={() => navigate('/login')}
              className="w-full py-2.5 px-4 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow transition flex items-center justify-center space-x-2"
            >
              <span>Proceed to Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Reset Verification Token
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste token from reset email"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 font-mono text-charcoal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                New Password (minimum 8 characters)
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                minLength={8}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow transition disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <span>Update Account Password</span>
              )}
            </button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="text-xs text-secondary-grey hover:text-charcoal font-semibold"
              >
                Cancel and return to Login
              </Link>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}
