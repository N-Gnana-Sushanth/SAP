import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { useNavigate } from 'react-router-dom';
import { X, Shield, GraduationCap, Briefcase, BookOpen, CheckCircle2, Clock, AlertCircle } from 'lucide-react';

export default function DemoAccountSwitcher({ isOpen, onClose }) {
  const { demoLogin } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [loadingEmail, setLoadingEmail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetch(apiUrl('/api/auth/demo-accounts'))
        .then(res => res.json())
        .then(data => setAccounts(data.accounts || []))
        .catch(err => console.error('Failed to load demo accounts:', err));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelectAccount = async (account) => {
    try {
      setError('');
      setLoadingEmail(account.email);
      const loggedUser = await demoLogin(account.email);
      onClose();
      if (loggedUser.role === 'admin') {
        navigate('/portal/admin');
      } else if (loggedUser.role === 'mentor') {
        navigate('/portal/mentor');
      } else if (loggedUser.role === 'faculty') {
        navigate('/portal/faculty');
      } else {
        navigate('/portal/student');
      }
    } catch (err) {
      setError(err.message || 'Failed to switch account');
    } finally {
      setLoadingEmail(null);
    }
  };

  const filteredAccounts = accounts.filter(acc => {
    if (activeTab === 'all') return true;
    if (activeTab === 'admin') return acc.role === 'admin';
    if (activeTab === 'mentor') return acc.role === 'mentor';
    if (activeTab === 'student') return acc.role === 'student';
    if (activeTab === 'faculty') return acc.role === 'faculty';
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full border border-platinum-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-lavender-300/20 rounded-lg text-lavender-200">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Instant Account Switcher</h3>
              <p className="text-xs text-lavender-200">
                1 Admin • 10 Mentors • 10 Students • 10 Faculty Coordinators
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 px-6 py-2.5 text-xs flex items-center space-x-2 border-b border-red-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab Filters */}
        <div className="px-6 pt-4 pb-2 border-b border-platinum-200 flex flex-wrap gap-2 items-center bg-platinum-50">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'all'
                ? 'bg-mocha-500 text-white shadow-sm'
                : 'text-mutedGrey hover:bg-platinum-200'
            }`}
          >
            All Accounts ({accounts.length})
          </button>
          <button
            onClick={() => setActiveTab('admin')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'admin'
                ? 'bg-mocha-500 text-white shadow-sm'
                : 'text-mutedGrey hover:bg-platinum-200'
            }`}
          >
            Administrator
          </button>
          <button
            onClick={() => setActiveTab('mentor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'mentor'
                ? 'bg-mocha-500 text-white shadow-sm'
                : 'text-mutedGrey hover:bg-platinum-200'
            }`}
          >
            Alumni Mentors
          </button>
          <button
            onClick={() => setActiveTab('student')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'student'
                ? 'bg-mocha-500 text-white shadow-sm'
                : 'text-mutedGrey hover:bg-platinum-200'
            }`}
          >
            Students
          </button>
          <button
            onClick={() => setActiveTab('faculty')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'faculty'
                ? 'bg-mocha-500 text-white shadow-sm'
                : 'text-mutedGrey hover:bg-platinum-200'
            }`}
          >
            Faculty Coordinators
          </button>
        </div>

        {/* Account List Grid */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-2.5">
          {filteredAccounts.map((acc) => (
            <div
              key={acc.id}
              onClick={() => handleSelectAccount(acc)}
              className="group p-3.5 border border-platinum-300 rounded-lg hover:border-mocha-400 hover:bg-platinum-50 cursor-pointer transition flex items-center justify-between"
            >
              <div className="flex items-center space-x-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  acc.role === 'admin' 
                    ? 'bg-mocha-100 text-mocha-700' 
                    : acc.role === 'mentor' 
                      ? 'bg-lavender-100 text-mocha-800' 
                      : acc.role === 'faculty'
                        ? 'bg-mocha-100 text-mocha-900 border border-mocha-200'
                        : 'bg-platinum-200 text-mutedGrey'
                }`}>
                  {acc.role === 'admin' ? (
                    <Shield className="w-5 h-5" />
                  ) : acc.role === 'mentor' ? (
                    <Briefcase className="w-5 h-5" />
                  ) : acc.role === 'faculty' ? (
                    <BookOpen className="w-5 h-5" />
                  ) : (
                    <GraduationCap className="w-5 h-5" />
                  )}
                </div>

                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-sm text-charcoal group-hover:text-mocha-600 transition">
                      {acc.name}
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      acc.role === 'admin'
                        ? 'bg-mocha-500 text-white'
                        : acc.role === 'mentor'
                          ? 'bg-lavender-300 text-mocha-900'
                          : acc.role === 'faculty'
                            ? 'bg-mocha-600 text-white'
                            : 'bg-platinum-300 text-charcoal'
                    }`}>
                      {acc.role}
                    </span>
                    {acc.role === 'mentor' && acc.approval_status === 'pending' && (
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 rounded-full flex items-center space-x-1">
                        <Clock className="w-2.5 h-2.5" />
                        <span>Pending Admin Review</span>
                      </span>
                    )}
                    {acc.role === 'mentor' && acc.approval_status === 'approved' && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full flex items-center space-x-1">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>Approved</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-mutedGrey mt-0.5">
                    {acc.email} • <span className="font-medium text-charcoal">{acc.department}</span>
                  </p>
                </div>
              </div>

              <div className="text-right">
                <button
                  disabled={loadingEmail === acc.email}
                  className="text-xs bg-mocha-50 text-mocha-700 group-hover:bg-mocha-500 group-hover:text-white font-semibold px-3 py-1.5 rounded-md border border-mocha-200 transition"
                >
                  {loadingEmail === acc.email ? 'Switching...' : 'Log In →'}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer info */}
        <div className="bg-platinum-100 px-6 py-3 border-t border-platinum-200 text-xs text-mutedGrey flex items-center justify-between">
          <span>Password for all demo accounts: <code className="bg-white px-1.5 py-0.5 rounded border border-platinum-300 text-mocha-700 font-mono">Mentoring@2024</code></span>
          <span>Admin Password: <code className="bg-white px-1.5 py-0.5 rounded border border-platinum-300 text-mocha-700 font-mono">Admin@College2024</code></span>
        </div>
      </div>
    </div>
  );
}
