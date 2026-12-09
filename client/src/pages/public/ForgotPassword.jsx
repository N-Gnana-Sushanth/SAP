import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  KeyRound,
  Lock,
  Clock,
  RotateCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { apiUrl } from '../../config/api';

export default function ForgotPassword() {
  const navigate = useNavigate();

  // Wizard Steps: 1 = Request OTP, 2 = Verify OTP, 3 = New Password, 4 = Success
  const [step, setStep] = useState(1);

  // Form Fields
  const [email, setEmail] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // UI States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Timers
  const [expiresSeconds, setExpiresSeconds] = useState(300); // 5 minutes
  const [resendCooldown, setResendCooldown] = useState(60); // 60 seconds

  // OTP Expiration Countdown (5 minutes)
  useEffect(() => {
    let timer;
    if (step === 2 && expiresSeconds > 0) {
      timer = setInterval(() => {
        setExpiresSeconds((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, expiresSeconds]);

  // Resend Cooldown Countdown (60 seconds)
  useEffect(() => {
    let cooldownTimer;
    if (step === 2 && resendCooldown > 0) {
      cooldownTimer = setInterval(() => {
        setResendCooldown((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(cooldownTimer);
  }, [step, resendCooldown]);

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins}:${remSecs < 10 ? '0' : ''}${remSecs}`;
  };

  // Step 1: Send 6-Digit OTP
  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (!email) {
      setError('Please enter your registered email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address format.');
      return;
    }

    setLoading(true);
    setError('');
    setInfoMessage('');

    try {
      const res = await fetch(apiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to request verification code.');
      }

      setMaskedEmail(data.maskedEmail || email);
      setInfoMessage(data.message || 'Verification code dispatched.');
      setExpiresSeconds(300); // Reset 5-minute countdown
      setResendCooldown(60); // 60-second cooldown
      setStep(2);
    } catch (err) {
      setError(err.message || 'Network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP handler
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;
    setError('');
    setInfoMessage('');
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/auth/resend-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to resend verification code.');
      }

      setInfoMessage('A fresh 6-digit verification code has been dispatched.');
      setOtp('');
      setExpiresSeconds(300);
      setResendCooldown(60);
    } catch (err) {
      setError(err.message || 'Failed to resend code.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify 6-Digit OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otp.trim();

    if (!cleanOtp) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('The verification code must consist of exactly 6 numeric digits.');
      return;
    }

    if (expiresSeconds <= 0) {
      setError('This verification code has expired. Please click "Resend Code" to request a new one.');
      return;
    }

    setLoading(true);
    setError('');
    setInfoMessage('');

    try {
      const res = await fetch(apiUrl('/api/auth/verify-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleanOtp
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }

      setResetToken(data.resetToken);
      setInfoMessage(data.message || 'Code verified successfully.');
      setStep(3);
    } catch (err) {
      setError(err.message || 'Failed to verify code.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Set New Password
  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (!newPassword || newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    setError('');
    setInfoMessage('');

    try {
      const res = await fetch(apiUrl('/api/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          new_password: newPassword,
          confirm_password: confirmPassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }

      setStep(4);
    } catch (err) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-platinum-100">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-2xl shadow-lg border border-platinum-300">
        
        {/* Step Progress Indicators */}
        <div className="flex items-center justify-center space-x-2 text-xs font-semibold text-mutedGrey mb-2">
          <span className={`px-2.5 py-1 rounded-full ${step >= 1 ? 'bg-mocha-500 text-white' : 'bg-platinum-200'}`}>1. Email</span>
          <span>&rarr;</span>
          <span className={`px-2.5 py-1 rounded-full ${step >= 2 ? 'bg-mocha-500 text-white' : 'bg-platinum-200'}`}>2. OTP</span>
          <span>&rarr;</span>
          <span className={`px-2.5 py-1 rounded-full ${step >= 3 ? 'bg-mocha-500 text-white' : 'bg-platinum-200'}`}>3. Password</span>
        </div>

        {/* Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex p-3 bg-lavender-200 text-mocha-900 rounded-xl mb-1 shadow-sm">
            {step === 3 ? <Lock className="w-6 h-6" /> : step === 4 ? <CheckCircle2 className="w-6 h-6 text-emerald-600" /> : <KeyRound className="w-6 h-6" />}
          </div>
          <h2 className="text-xl font-bold text-charcoal tracking-tight">
            {step === 1 && 'Reset Account Password'}
            {step === 2 && 'Enter 6-Digit Verification Code'}
            {step === 3 && 'Create New Password'}
            {step === 4 && 'Password Reset Complete'}
          </h2>
          <p className="text-xs text-secondary-grey max-w-xs mx-auto">
            {step === 1 && 'Enter your registered college or alumni email address to receive a secure 6-digit OTP.'}
            {step === 2 && `We sent a single-use code to ${maskedEmail || email}. Enter it below.`}
            {step === 3 && 'Choose a strong new password with at least 8 characters.'}
            {step === 4 && 'Your password has been successfully updated.'}
          </p>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-tight">{error}</span>
          </div>
        )}

        {/* Global Info Banner */}
        {infoMessage && step !== 4 && (
          <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-200 flex items-start space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="leading-tight">{infoMessage}</span>
          </div>
        )}

        {/* STEP 1: Email Input */}
        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-bold text-charcoal mb-1">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-mutedGrey absolute left-3 top-3" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@college.edu or name@gprec.ac.in"
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Code...</span>
                </>
              ) : (
                <span>Send 6-Digit OTP</span>
              )}
            </button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="text-xs text-secondary-grey hover:text-charcoal font-semibold inline-flex items-center space-x-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Login</span>
              </Link>
            </div>
          </form>
        )}

        {/* STEP 2: 6-Digit OTP Verification */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="otp" className="block text-xs font-bold text-charcoal">
                  6-Digit Verification Code
                </label>
                <span className={`text-[11px] font-semibold flex items-center space-x-1 ${expiresSeconds < 60 ? 'text-red-600' : 'text-mutedGrey'}`}>
                  <Clock className="w-3 h-3" />
                  <span>Expires in: {formatTime(expiresSeconds)}</span>
                </span>
              </div>

              <input
                id="otp"
                type="text"
                maxLength={6}
                autoFocus
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full text-center tracking-[10px] text-2xl font-mono py-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-bold"
              />
              <p className="text-[11px] text-secondary-grey mt-1.5 text-center">
                Check your email inbox or spam folder. Maximum 5 attempts allowed.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6 || expiresSeconds <= 0}
              className="w-full py-2.5 px-4 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Code...</span>
                </>
              ) : (
                <span>Verify Code & Continue</span>
              )}
            </button>

            {/* Resend Code Bar with 60s Cooldown */}
            <div className="flex items-center justify-between text-xs pt-1 border-t border-platinum-200">
              <button
                type="button"
                onClick={() => { setStep(1); setOtp(''); setError(''); }}
                className="text-secondary-grey hover:underline text-[11px]"
              >
                Change email address
              </button>

              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleResendOtp}
                className="text-mocha-600 hover:underline font-bold disabled:text-mutedGrey disabled:no-underline flex items-center space-x-1 text-[11px]"
              >
                <RotateCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>
                  {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Enter New Password */}
        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                New Password (minimum 8 characters)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  className="w-full pl-3 pr-10 py-2.5 text-xs bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-mutedGrey hover:text-charcoal"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full pl-3 pr-10 py-2.5 text-xs bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-3 text-mutedGrey hover:text-charcoal"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !newPassword || !confirmPassword}
              className="w-full py-2.5 px-4 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50 flex items-center justify-center space-x-2"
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
          </form>
        )}

        {/* STEP 4: Success Confirmation */}
        {step === 4 && (
          <div className="space-y-5 text-center">
            <div className="p-4 bg-emerald-50 text-emerald-800 text-xs rounded-xl border border-emerald-200 space-y-2">
              <div className="font-bold text-emerald-900 text-sm">
                Password Successfully Reset!
              </div>
              <p className="text-secondary-grey text-[11px]">
                Your account password has been securely updated. You can now log into your college mentoring account with your new credentials.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-2.5 px-4 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow-sm transition flex items-center justify-center space-x-2"
            >
              <span>Proceed to Login</span>
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
