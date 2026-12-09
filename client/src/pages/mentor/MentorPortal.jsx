import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { 
  Briefcase, Users, Calendar, Clock, CheckCircle2, XCircle, 
  AlertCircle, AlertTriangle, ExternalLink, ShieldCheck, Plus, BookOpen, Send, X, Star,
  LayoutDashboard, Menu, LogOut, Sliders, RefreshCw, User
} from 'lucide-react';
import TimeRangePicker12Hour from '../../components/TimeRangePicker12Hour';
import { parse12HourTime, timeToMinutes } from '../../components/TimePicker12Hour';

export default function MentorPortal() {
  const { user, token, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'requests' | 'mentees' | 'sessions' | 'availability' | 'profile'
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Modals & form state
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [selectedSessionForComplete, setSelectedSessionForComplete] = useState(null);
  const [completeForm, setCompleteForm] = useState({ mentor_notes: '', action_items: '' });

  const [declineModalOpen, setDeclineModalOpen] = useState(false);
  const [selectedSessionForDecline, setSelectedSessionForDecline] = useState(null);
  const [declineReason, setDeclineReason] = useState('');
  const [feedbackList, setFeedbackList] = useState([]);

  const [availabilityForm, setAvailabilityForm] = useState({
    availability_schedule: '',
    meeting_link: ''
  });
  const [scheduleDay, setScheduleDay] = useState('Saturdays');
  const [scheduleStartTime, setScheduleStartTime] = useState('10:00 AM');
  const [scheduleEndTime, setScheduleEndTime] = useState('01:00 PM');

  const [profileForm, setProfileForm] = useState({
    company: '',
    job_role: '',
    industry: '',
    employment_status: 'Employed Full-time',
    years_of_experience: 1,
    linkedin_url: '',
    areas_of_expertise: '',
    preferred_mentoring_topics: '',
    preferred_meeting_mode: 'Hybrid',
    bio: '',
    phone: '',
    personal_email: '',
    professional_email: ''
  });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [resourceForm, setResourceForm] = useState({
    title: '',
    category: 'Technical Skills',
    description: '',
    url: ''
  });

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Unread notification counts for sidebar badges
  const [notificationCounts, setNotificationCounts] = useState({
    overview: 0,
    requests: 0,
    mentees: 0,
    sessions: 0,
    availability: 0,
    profile: 0
  });

  const fetchNotificationCounts = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/mentor/notification-counts'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.counts) setNotificationCounts(data.counts);
      }
    } catch (e) {}
  };

  const markSectionSeen = async (category) => {
    if (!token) return;
    try {
      setNotificationCounts(prev => ({ ...prev, [category]: 0 }));
      const res = await fetch(apiUrl('/api/mentor/notifications/mark-seen'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ category })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.counts) setNotificationCounts(data.counts);
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchDashboard();
    fetchNotificationCounts();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      fetchNotificationCounts();
    }, 5000);
    return () => clearInterval(interval);
  }, [token]);

  useEffect(() => {
    if (activeTab) {
      markSectionSeen(activeTab);
    }
  }, [activeTab]);

  const fetchDashboard = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [res, fbRes] = await Promise.all([
        fetch(apiUrl('/api/mentor/dashboard'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/mentor/feedback'), { headers: { Authorization: `Bearer ${token}` } })
      ]);
      if (res.ok) {
        const data = await res.json();
        setDashboardData(data);
        if (data.notificationCounts) {
          setNotificationCounts(data.notificationCounts);
        }
        if (data.mentor && data.mentor.profile) {
          setAvailabilityForm({
            availability_schedule: data.mentor.profile.availability_schedule || '',
            meeting_link: data.mentor.profile.meeting_link || ''
          });
          const p = data.mentor.profile;
          setProfileForm({
            company: p.company || '',
            job_role: p.job_role || '',
            industry: p.industry || '',
            employment_status: p.employment_status || 'Employed Full-time',
            years_of_experience: p.years_of_experience || 1,
            linkedin_url: p.linkedin_url || '',
            areas_of_expertise: p.areas_of_expertise || '',
            preferred_mentoring_topics: p.preferred_mentoring_topics || '',
            preferred_meeting_mode: p.preferred_meeting_mode || 'Hybrid',
            bio: p.bio || '',
            phone: p.phone || '',
            personal_email: p.personal_email || '',
            professional_email: p.professional_email || ''
          });
        }
      }
      if (fbRes.ok) {
        const fbData = await fbRes.json();
        setFeedbackList(fbData.feedback || []);
      }
    } catch (err) {
      console.error('Failed to load mentor dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setStatusMessage('');
    setErrorMessage('');

    // Validate personal email (mandatory for mentors)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!profileForm.personal_email || !profileForm.personal_email.trim()) {
      setErrorMessage('Personal email address is required. Student match notifications are delivered here.');
      setProfileSaving(false);
      return;
    }
    if (!emailRegex.test(profileForm.personal_email.trim())) {
      setErrorMessage('Please provide a valid personal email format.');
      setProfileSaving(false);
      return;
    }
    if (profileForm.professional_email && profileForm.professional_email.trim()) {
      if (!emailRegex.test(profileForm.professional_email.trim())) {
        setErrorMessage('Please provide a valid professional email format.');
        setProfileSaving(false);
        return;
      }
    }

    try {
      const res = await fetch(apiUrl('/api/mentor/profile'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(profileForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Alumni profile details updated successfully!');
      setIsEditingProfile(false);
      fetchDashboard();
      refreshUser();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRespondSession = async (sessionId, action, declineText = '') => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/mentor/sessions/${sessionId}/respond`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action,
          decline_reason: declineText
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(action === 'accept' ? 'Session accepted!' : 'Session request declined.');
      setDeclineModalOpen(false);
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleRespondMatchRequest = async (requestId, action) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/mentor/match-requests/${requestId}/respond`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      fetchDashboard();
      refreshUser();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleCompleteSession = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    try {
      const res = await fetch(apiUrl(`/api/mentor/sessions/${selectedSessionForComplete.id}/complete`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(completeForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Session recorded as completed with mentoring action items.');
      setCompleteModalOpen(false);
      setCompleteForm({ mentor_notes: '', action_items: '' });
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleUpdateAvailability = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    const startP = parse12HourTime(scheduleStartTime);
    const endP = parse12HourTime(scheduleEndTime);
    const startM = timeToMinutes(startP.hour, startP.minute, startP.period);
    const endM = timeToMinutes(endP.hour, endP.minute, endP.period);
    if (endM <= startM) {
      setErrorMessage('End time must be later than start time.');
      return;
    }

    const compiledSchedule = `${scheduleDay} ${scheduleStartTime} - ${scheduleEndTime}`;
    const payload = {
      ...availabilityForm,
      availability_schedule: compiledSchedule
    };

    try {
      const res = await fetch(apiUrl('/api/mentor/availability'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Availability updated successfully!');
      setAvailabilityForm(payload);
      refreshUser();
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleShareResource = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    try {
      const res = await fetch(apiUrl('/api/mentor/resources'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(resourceForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Resource shared with all your assigned mentees!');
      setResourceModalOpen(false);
      setResourceForm({ title: '', category: 'Technical Skills', description: '', url: '' });
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-platinum-200 py-20 text-center">
        <div className="w-10 h-10 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-sm text-secondary-grey font-medium">Loading Alumni Mentor Portal...</p>
      </div>
    );
  }

  const isApproved = dashboardData ? dashboardData.isApproved : false;
  const mentees = dashboardData?.mentees || [];
  const maxMentees = dashboardData?.maxMentees || 3;

  // Dynamic navigation items matching Admin Portal design standard
  const navItems = [
    {
      id: 'overview',
      label: 'Mentor Overview',
      icon: LayoutDashboard,
      badge: notificationCounts.overview > 0 ? notificationCounts.overview : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'overview',
      onClick: () => {
        setActiveTab('overview');
        markSectionSeen('overview');
      }
    },
    {
      id: 'requests',
      label: 'Match Requests',
      icon: Sliders,
      badge: notificationCounts.requests > 0 ? notificationCounts.requests : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'requests',
      onClick: () => {
        setActiveTab('requests');
        markSectionSeen('requests');
      }
    },
    {
      id: 'mentees',
      label: 'Assigned Mentees',
      icon: Users,
      badge: notificationCounts.mentees > 0 ? notificationCounts.mentees : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'mentees',
      onClick: () => {
        setActiveTab('mentees');
        markSectionSeen('mentees');
      }
    },
    {
      id: 'sessions',
      label: 'Sessions & Requests',
      icon: Calendar,
      badge: notificationCounts.sessions > 0 ? notificationCounts.sessions : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'sessions',
      onClick: () => {
        setActiveTab('sessions');
        markSectionSeen('sessions');
      }
    },
    {
      id: 'availability',
      label: 'Availability & Setup',
      icon: Clock,
      badge: notificationCounts.availability > 0 ? notificationCounts.availability : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'availability',
      onClick: () => {
        setActiveTab('availability');
        markSectionSeen('availability');
      }
    },
    {
      id: 'profile',
      label: 'My Mentor Profile',
      icon: User,
      badge: notificationCounts.profile > 0 ? notificationCounts.profile : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'profile',
      onClick: () => {
        setActiveTab('profile');
        markSectionSeen('profile');
      }
    },
    {
      id: 'logout',
      label: 'Logout',
      icon: LogOut,
      isActive: false,
      onClick: () => {
        logout();
        navigate('/login');
      }
    }
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col md:flex-row bg-platinum-200">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-mocha-600 text-white p-4 flex flex-col justify-between shadow-2xl md:hidden overflow-y-auto transition-transform duration-200 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-mocha-500/40 pb-3">
            <div className="flex items-center space-x-2">
              <Briefcase className="w-5 h-5 text-lavender-300" />
              <span className="font-bold text-sm text-white">Mentor Navigation</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1 rounded-lg text-platinum-200 hover:text-white hover:bg-mocha-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.isActive;
              const isLogout = item.id === 'logout';
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    item.onClick();
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs transition duration-150 text-left ${
                    active
                      ? 'bg-lavender-300 text-mocha-900 font-bold shadow-xs'
                      : isLogout
                      ? 'text-platinum-200 hover:text-white hover:bg-red-900/40 font-medium'
                      : 'text-white/85 hover:text-white hover:bg-mocha-500/60 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-mocha-900'
                        : isLogout
                        ? 'text-platinum-300'
                        : 'text-lavender-200'
                    }`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge !== 0 && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ml-2 ${item.badgeColor || 'bg-lavender-200 text-mocha-900'}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-mocha-500/40 text-[10px] text-lavender-200/70 text-center">
          GPREC Alumni Mentoring
        </div>
      </aside>

      {/* Desktop Left-Side Vertical Sidebar */}
      <aside className="w-64 xl:w-72 bg-mocha-600 text-white shrink-0 md:sticky md:top-16 md:h-[calc(100vh-4rem)] md:overflow-y-auto border-r border-mocha-700/60 shadow-md flex-col justify-between hidden md:flex">
        <div className="p-3.5 space-y-4">
          {/* Mentor Header Badge inside Sidebar */}
          <div className="p-3 bg-mocha-700/70 rounded-xl border border-white/10 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-mocha-800 border border-white/20 flex items-center justify-center text-lavender-300 shrink-0 shadow-xs">
              <Briefcase className="w-5 h-5 text-lavender-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-white truncate block">Mentor Console</span>
                <span className="text-[9px] bg-lavender-300 text-mocha-900 font-extrabold px-1.5 py-0.2 rounded uppercase">
                  Alumni
                </span>
              </div>
              <span className="text-[10px] text-lavender-200 truncate block">
                {user?.name}
              </span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.isActive;
              const isLogout = item.id === 'logout';
              return (
                <button
                  key={item.id}
                  onClick={item.onClick}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs transition duration-150 text-left ${
                    active
                      ? 'bg-lavender-300 text-mocha-900 font-bold shadow-xs'
                      : isLogout
                      ? 'text-platinum-200 hover:text-white hover:bg-red-900/40 font-medium'
                      : 'text-white/85 hover:text-white hover:bg-mocha-500/60 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-mocha-900'
                        : isLogout
                        ? 'text-platinum-300'
                        : 'text-lavender-200'
                    }`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge !== 0 && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ml-2 ${item.badgeColor || 'bg-lavender-200 text-mocha-900'}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3.5 border-t border-mocha-500/40 text-[10px] text-lavender-200/70 text-center">
          G. Pulla Reddy Engineering College<br />
          <span className="text-[9px] opacity-75">Autonomous • Kurnool</span>
        </div>
      </aside>

      {/* Main Dashboard Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
        {/* Mobile Navigation Toggle */}
        <div className="md:hidden flex items-center justify-between bg-white p-3 rounded-xl border border-platinum-300 shadow-xs">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-mocha-600 flex items-center justify-center text-lavender-300 font-bold text-xs">
              <Briefcase className="w-4 h-4 text-lavender-300" />
            </div>
            <div>
              <span className="text-xs font-bold text-charcoal block leading-tight">Mentor Console</span>
              <span className="text-[10px] text-secondary-grey">
                {navItems.find(i => i.isActive)?.label || 'Dashboard'}
              </span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-mocha-600 hover:bg-mocha-700 text-white text-xs font-bold rounded-lg shadow-xs transition"
          >
            <Menu className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>

        {/* Missing Personal Email Warning Banner */}
        {(!user.profile?.personal_email && !dashboardData?.mentor?.profile?.personal_email) && (
          <div className="bg-amber-50 border-l-4 border-l-amber-500 border border-amber-200 p-4 rounded-xl flex items-center justify-between text-xs text-amber-900 shadow-xs">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="font-bold text-charcoal">Action Required: Add Your Personal Email Address</p>
                <p className="text-secondary-grey text-[11px]">
                  Student mentorship match request notifications are delivered directly to your personal inbox. Please update your profile so you do not miss incoming student requests.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setActiveTab('profile');
                setIsEditingProfile(true);
              }}
              className="px-3.5 py-1.5 bg-mocha-600 hover:bg-mocha-700 text-white font-semibold rounded-lg text-xs transition shrink-0 ml-3"
            >
              Update Profile
            </button>
          </div>
        )}

        {/* Pending Approval Notice if applicable */}
        {!isApproved && (
          <div className="bg-amber-50 border-l-4 border-l-amber-500 border border-amber-200 p-5 rounded-xl flex items-start space-x-3 text-xs text-amber-900">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-charcoal">Account Pending Administrator Approval</h4>
              <p>
                Your registration has been submitted and is currently awaiting administrator review. Once verified, the program coordinator can match student mentees to your profile according to your capacity. You can update your availability schedule below in the meantime.
              </p>
            </div>
          </div>
        )}

        {/* Global Alerts */}
        {statusMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center justify-between shadow-2xs">
            <span className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusMessage}</span>
            </span>
            <button onClick={() => setStatusMessage('')} className="text-emerald-700 font-bold">✕</button>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center justify-between shadow-2xs">
            <span className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </span>
            <button onClick={() => setErrorMessage('')} className="text-red-700 font-bold">✕</button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* a. Overview Header Banner */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-platinum-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5">
                <div className="w-12 h-12 rounded-xl bg-mocha-600 flex items-center justify-center text-lavender-300 font-extrabold text-xl shadow-xs shrink-0">
                  <Briefcase className="w-6 h-6 text-lavender-300" />
                </div>
                <div>
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-charcoal leading-tight">
                      {user.name}
                    </h1>
                    <span className="text-[10px] bg-lavender-300 text-mocha-900 font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                      Alumni Mentor
                    </span>
                    {isApproved ? (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>Pending Verification</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    {user.profile ? `${user.profile.job_role} at ${user.profile.company}` : 'Alumni Professional'} • {user.profile?.department} (Batch '{String(user.profile?.graduation_year).slice(-2)})
                  </p>
                  <div className="text-[11px] text-mutedGrey mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>College Email: <strong className="text-charcoal font-medium">{user.email}</strong></span>
                    <span>Personal Email: <strong className="text-charcoal font-medium">{user.profile?.personal_email || 'Not provided'}</strong></span>
                    {user.profile?.professional_email && (
                      <span>Professional Email: <strong className="text-charcoal font-medium">{user.profile.professional_email}</strong></span>
                    )}
                    <span>Phone: <strong className="text-charcoal font-medium">{user.profile?.phone || 'Not provided'}</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3 self-start md:self-auto">
                <div className="text-right hidden sm:block">
                  <span className="text-[10px] uppercase font-bold text-mutedGrey block">System Status</span>
                  <span className="text-xs font-semibold text-emerald-700 flex items-center justify-end space-x-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Online</span>
                  </span>
                </div>
                <button
                  onClick={() => setResourceModalOpen(true)}
                  className="bg-mocha-600 hover:bg-mocha-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition shadow-xs flex items-center space-x-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-lavender-300" />
                  <span>Share Resource</span>
                </button>
                <button
                  onClick={fetchDashboard}
                  className="p-2 bg-platinum-100 hover:bg-platinum-200 text-charcoal rounded-xl border border-platinum-300 transition"
                  title="Refresh records"
                >
                  <RefreshCw className={`w-4 h-4 text-mocha-700 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* b. 4 Summary Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Active Mentees */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Active Mentees</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {mentees.length} <span className="text-base text-mutedGrey font-medium">/ {maxMentees}</span>
                  </span>
                  <span className="text-[11px] text-mocha-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{mentees.length >= maxMentees ? 'At maximum capacity' : `${maxMentees - mentees.length} open slots`}</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-mocha-50 text-mocha-700 flex items-center justify-center shrink-0 border border-mocha-100">
                  <Users className="w-6 h-6 text-mocha-600" />
                </div>
              </div>

              {/* Card 2: Match Requests */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Match Requests</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {dashboardData?.pendingMatchRequestsCount || 0}
                  </span>
                  <span className="text-[11px] text-amber-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{dashboardData?.pendingMatchRequestsCount > 0 ? 'Pending action' : `${dashboardData?.incomingMatchRequests?.length || 0} total received`}</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-100">
                  <Sliders className="w-6 h-6 text-amber-600" />
                </div>
              </div>

              {/* Card 3: Session Requests */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Pending Sessions</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {dashboardData?.pendingRequests?.length || 0}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{dashboardData?.recentSessions?.length || 0} completed sessions</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-lavender-100 text-mocha-900 flex items-center justify-center shrink-0 border border-lavender-200">
                  <Calendar className="w-6 h-6 text-mocha-700" />
                </div>
              </div>

              {/* Card 4: Mentee Rating */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Mentee Rating</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {feedbackList.length > 0 ? (feedbackList.reduce((acc, f) => acc + f.rating, 0) / feedbackList.length).toFixed(1) + ' ★' : '5.0 ★'}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{feedbackList.length} verified mentee reviews</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                  <Star className="w-6 h-6 text-emerald-600 fill-amber-400" />
                </div>
              </div>
            </div>

            {/* Incoming Mentorship Requests on Overview */}
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-platinum-200 pb-3">
                <div>
                  <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                    <span>Incoming Mentorship Requests from Students</span>
                    {dashboardData?.pendingMatchRequestsCount > 0 && (
                      <span className="text-xs bg-red-100 text-red-800 font-bold px-2 py-0.5 rounded-full">
                        {dashboardData.pendingMatchRequestsCount} Pending Action
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Review student background, career interests, contact details, and decide whether to accept into your mentee cohort.
                  </p>
                </div>

                <div className="text-xs text-secondary-grey shrink-0 bg-platinum-100 px-3 py-1.5 rounded-lg border border-platinum-200">
                  Cohort Capacity: <strong className="text-charcoal font-bold">{mentees.length} / {maxMentees} Mentees</strong>
                </div>
              </div>

              {!dashboardData?.incomingMatchRequests || dashboardData.incomingMatchRequests.length === 0 ? (
                <div className="p-6 text-center bg-platinum-50 rounded-xl border border-dashed border-platinum-300">
                  <p className="text-xs text-secondary-grey">No incoming student mentorship match requests at this time.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboardData.incomingMatchRequests.map((req) => (
                    <div
                      key={req.id}
                      className={`p-5 rounded-xl border transition ${
                        req.status === 'Pending'
                          ? 'border-mocha-300 bg-lavender-50/20 shadow-xs'
                          : 'border-platinum-300 bg-white'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center space-x-2 flex-wrap">
                            <h4 className="font-bold text-sm text-charcoal">{req.student_name}</h4>
                            <span className="text-[11px] text-mutedGrey font-mono bg-platinum-100 px-2 py-0.5 rounded">
                              {req.student_roll}
                            </span>
                            <span className="text-[11px] text-mocha-700 font-semibold bg-lavender-100 px-2 py-0.5 rounded">
                              {req.student_department} • {req.student_academic_year}
                            </span>
                            {req.status === 'Pending' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center space-x-1">
                                <Clock className="w-3 h-3" />
                                <span>Pending Action</span>
                              </span>
                            )}
                            {req.status === 'Accepted' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center space-x-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Accepted & Paired</span>
                              </span>
                            )}
                            {req.status === 'Rejected' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800 flex items-center space-x-1">
                                <X className="w-3 h-3" />
                                <span>Declined</span>
                              </span>
                            )}
                          </div>

                          {/* Student Contact Info */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-platinum-100 p-2.5 rounded-lg border border-platinum-200">
                            <div>
                              <span className="text-mutedGrey block text-[10px] font-semibold uppercase">College Email</span>
                              <span className="font-medium text-charcoal">{req.student_email}</span>
                            </div>
                            <div>
                              <span className="text-mutedGrey block text-[10px] font-semibold uppercase">Personal Email</span>
                              <span className="font-medium text-charcoal">{req.student_personal_email || 'Not provided'}</span>
                            </div>
                            <div>
                              <span className="text-mutedGrey block text-[10px] font-semibold uppercase">Phone Number</span>
                              <span className="font-medium text-charcoal">{req.student_phone || 'Not provided'}</span>
                            </div>
                          </div>

                          {/* Student Academic Ambition */}
                          <div className="space-y-1 text-xs text-secondary-grey pt-1">
                            <div>
                              <strong className="text-charcoal font-semibold">Career Interests: </strong>
                              <span>{req.student_career_interests}</span>
                            </div>
                            <div>
                              <strong className="text-charcoal font-semibold">Skills to Develop: </strong>
                              <span>{req.student_skills_to_develop}</span>
                            </div>
                            <div>
                              <strong className="text-charcoal font-semibold">Mentoring Goals: </strong>
                              <span>{req.student_mentoring_goals}</span>
                            </div>
                            {req.message && (
                              <div className="mt-2 p-2.5 bg-white rounded-lg border border-platinum-200 text-xs italic text-charcoal">
                                <span className="font-semibold not-italic text-mocha-700 block text-[10px] uppercase">Student Note:</span>
                                "{req.message}"
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons for Pending Requests */}
                        {req.status === 'Pending' && (
                          <div className="flex lg:flex-col items-center gap-2 shrink-0 self-end lg:self-center">
                            {mentees.length >= maxMentees ? (
                              <span className="text-[11px] text-red-700 font-semibold bg-red-50 p-2 rounded-lg border border-red-200 text-center">
                                Max Capacity (3/3)
                              </span>
                            ) : (
                              <button
                                onClick={() => handleRespondMatchRequest(req.id, 'accept')}
                                className="w-full text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-3.5 py-2 rounded-lg transition shadow-xs flex items-center justify-center space-x-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Accept Match</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleRespondMatchRequest(req.id, 'reject')}
                              className="w-full text-xs font-semibold bg-platinum-200 hover:bg-red-50 text-red-700 hover:border-red-300 border border-transparent px-3.5 py-2 rounded-lg transition flex items-center justify-center space-x-1.5"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Decline</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Requests Alert List */}
            {dashboardData?.pendingRequests?.length > 0 && (
              <div className="college-card p-6 border-l-4 border-l-amber-500 border border-platinum-300 space-y-3 bg-amber-50/30">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <h3 className="font-bold text-sm text-charcoal">Session Requests Needing Confirmation</h3>
                </div>

                <div className="space-y-3">
                  {dashboardData.pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 bg-white rounded-lg border border-platinum-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs text-charcoal">{req.student_name}</span>
                          <span className="text-[10px] text-mutedGrey">({req.student_department})</span>
                        </div>
                        <h4 className="font-semibold text-xs text-mocha-700">{req.session_topic}</h4>
                        <p className="text-xs text-secondary-grey flex items-center space-x-3">
                          <span>📅 {req.session_date}</span>
                          <span>⏰ {req.start_time} - {req.end_time}</span>
                          <span>Mode: {req.meeting_mode}</span>
                        </p>
                        {req.agenda && <p className="text-[11px] text-mutedGrey italic">Agenda: {req.agenda}</p>}
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <button
                          onClick={() => handleRespondSession(req.id, 'accept')}
                          className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg transition"
                        >
                          Accept Session ✓
                        </button>
                        <button
                          onClick={() => {
                            setSelectedSessionForDecline(req);
                            setDeclineModalOpen(true);
                          }}
                          className="text-xs text-red-600 hover:bg-red-50 border border-red-200 font-semibold px-3 py-1.5 rounded-lg transition"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upcoming Confirmed Sessions */}
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-mocha-500" />
                  <h3 className="font-bold text-sm text-charcoal">Upcoming Confirmed Sessions</h3>
                </div>
              </div>

              {dashboardData?.upcomingSessions?.length === 0 ? (
                <p className="text-xs text-mutedGrey italic">No confirmed upcoming sessions on your calendar.</p>
              ) : (
                <div className="space-y-3">
                  {dashboardData.upcomingSessions.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 bg-platinum-100 rounded-lg border border-platinum-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs text-charcoal">{s.student_name}</span>
                          <span className="text-[10px] text-mutedGrey">({s.student_department})</span>
                        </div>
                        <h4 className="font-semibold text-xs text-charcoal">{s.session_topic}</h4>
                        <p className="text-xs text-secondary-grey flex items-center space-x-3">
                          <span>📅 {s.session_date}</span>
                          <span>⏰ {s.start_time} - {s.end_time}</span>
                          <span>Mode: {s.meeting_mode}</span>
                        </p>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {s.meeting_link && (
                          <a
                            href={s.meeting_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs bg-platinum-200 hover:bg-platinum-300 text-charcoal font-semibold px-3 py-1.5 rounded-lg inline-flex items-center space-x-1"
                          >
                            <span>Meeting Link</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          onClick={() => {
                            setSelectedSessionForComplete(s);
                            setCompleteModalOpen(true);
                          }}
                          className="text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold px-3.5 py-1.5 rounded-lg transition"
                        >
                          Mark Completed ✓
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB: MATCH REQUESTS */}
        {activeTab === 'requests' && (
          <div className="space-y-6">
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-platinum-200 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-charcoal">
                    Incoming Mentorship Match Requests
                  </h2>
                  <p className="text-xs text-secondary-grey">
                    Direct applications from students requesting you as their primary mentor.
                  </p>
                </div>
                <div className="text-xs text-secondary-grey shrink-0 bg-platinum-100 px-3 py-1.5 rounded-lg border border-platinum-200">
                  Current Cohort: <strong className="text-charcoal font-bold">{mentees.length} / {maxMentees} Mentees</strong>
                </div>
              </div>

              {!dashboardData?.incomingMatchRequests || dashboardData.incomingMatchRequests.length === 0 ? (
                <div className="p-12 text-center bg-platinum-50 rounded-xl border border-dashed border-platinum-300">
                  <Users className="w-10 h-10 text-mutedGrey mx-auto mb-2" />
                  <h3 className="font-bold text-base text-charcoal">No incoming match requests</h3>
                  <p className="text-xs text-secondary-grey mt-1">
                    When students request your mentorship through the Find a Mentor directory, their requests will appear here for your review.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboardData.incomingMatchRequests.map((req) => (
                    <div
                      key={req.id}
                      className={`p-6 rounded-xl border transition shadow-xs ${
                        req.status === 'Pending'
                          ? 'border-mocha-300 bg-white'
                          : 'border-platinum-300 bg-platinum-50'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-3 flex-1">
                          <div className="flex items-center space-x-2 flex-wrap">
                            <h3 className="font-bold text-base text-charcoal">{req.student_name}</h3>
                            <span className="text-xs text-mutedGrey font-mono bg-platinum-100 px-2 py-0.5 rounded">
                              {req.student_roll}
                            </span>
                            <span className="text-xs text-mocha-700 font-semibold bg-lavender-100 px-2 py-0.5 rounded">
                              {req.student_department} • {req.student_academic_year}
                            </span>
                            {req.status === 'Pending' && (
                              <span className="text-xs font-bold px-3 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center space-x-1 border border-amber-200">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Pending Action</span>
                              </span>
                            )}
                            {req.status === 'Accepted' && (
                              <span className="text-xs font-bold px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center space-x-1 border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Accepted & Paired</span>
                              </span>
                            )}
                            {req.status === 'Rejected' && (
                              <span className="text-xs font-bold px-3 py-0.5 rounded-full bg-red-100 text-red-800 flex items-center space-x-1 border border-red-200">
                                <X className="w-3.5 h-3.5" />
                                <span>Declined</span>
                              </span>
                            )}
                          </div>

                          {/* Student Contact Information */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-platinum-100 p-3 rounded-lg border border-platinum-200">
                            <div>
                              <span className="text-mutedGrey block text-[10px] font-semibold uppercase">College Email</span>
                              <span className="font-medium text-charcoal">{req.student_email}</span>
                            </div>
                            <div>
                              <span className="text-mutedGrey block text-[10px] font-semibold uppercase">Personal Email</span>
                              <span className="font-medium text-charcoal">{req.student_personal_email || 'Not provided'}</span>
                            </div>
                            <div>
                              <span className="text-mutedGrey block text-[10px] font-semibold uppercase">Contact Phone</span>
                              <span className="font-medium text-charcoal">{req.student_phone || 'Not provided'}</span>
                            </div>
                          </div>

                          {/* Mentorship Ambitions */}
                          <div className="space-y-1.5 text-xs text-secondary-grey">
                            <div>
                              <strong className="text-charcoal font-semibold">Career Interests: </strong>
                              <span>{req.student_career_interests}</span>
                            </div>
                            <div>
                              <strong className="text-charcoal font-semibold">Skills to Develop: </strong>
                              <span>{req.student_skills_to_develop}</span>
                            </div>
                            <div>
                              <strong className="text-charcoal font-semibold">Mentoring Goals: </strong>
                              <span>{req.student_mentoring_goals}</span>
                            </div>
                            <div>
                              <strong className="text-charcoal font-semibold">Preferred Meeting Mode: </strong>
                              <span>{req.student_meeting_mode || 'Hybrid'}</span>
                            </div>
                            {req.message && (
                              <div className="mt-2 p-3 bg-white rounded-lg border border-platinum-200 text-xs italic text-charcoal">
                                <span className="font-semibold not-italic text-mocha-700 block text-[10px] uppercase">Student Note:</span>
                                "{req.message}"
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action buttons */}
                        {req.status === 'Pending' && (
                          <div className="flex lg:flex-col items-center gap-2 shrink-0 self-end lg:self-center">
                            {mentees.length >= maxMentees ? (
                              <div className="text-[11px] text-red-700 font-semibold bg-red-50 p-2.5 rounded-lg border border-red-200 text-center max-w-[140px]">
                                Capacity Limit (3/3 Mentees)
                              </div>
                            ) : (
                              <button
                                onClick={() => handleRespondMatchRequest(req.id, 'accept')}
                                className="w-full text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-4 py-2 rounded-lg transition shadow-xs flex items-center justify-center space-x-1.5"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Accept Match</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleRespondMatchRequest(req.id, 'reject')}
                              className="w-full text-xs font-semibold bg-platinum-200 hover:bg-red-50 text-red-700 hover:border-red-300 border border-transparent px-4 py-2 rounded-lg transition flex items-center justify-center space-x-1.5"
                            >
                              <X className="w-4 h-4" />
                              <span>Decline</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ASSIGNED MENTEES */}
        {activeTab === 'mentees' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-charcoal">Your Assigned Student Mentees</h2>
                <p className="text-xs text-secondary-grey">
                  Capacity: {mentees.length} of {maxMentees} students assigned. You can only view profiles of your own mentees.
                </p>
              </div>
            </div>

            {mentees.length === 0 ? (
              <div className="college-card p-12 text-center border border-platinum-300">
                <Users className="w-10 h-10 text-mutedGrey mx-auto mb-2" />
                <h3 className="font-bold text-base text-charcoal">No mentees assigned yet</h3>
                <p className="text-xs text-secondary-grey mt-1">
                  The administrator matches students based on your engineering discipline and availability.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {mentees.map((m) => (
                  <div key={m.student_id} className="college-card p-6 border border-platinum-300 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-xl bg-lavender-100 text-mocha-700 font-bold flex items-center justify-center border border-lavender-200">
                          {m.student_name.replace(/Demo Student \d+ \((.*?)\)/, '$1').charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-charcoal">
                            {m.student_name.replace(/Demo Student \d+ \((.*?)\)/, '$1')}
                          </h4>
                          <p className="text-xs text-mutedGrey">
                            {m.department} • {m.academic_year}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] bg-platinum-200 text-charcoal font-mono px-2 py-0.5 rounded">
                        {m.student_roll}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-secondary-grey">
                      <div>
                        <span className="font-semibold text-charcoal block">Career Aspirations:</span>
                        <p>{m.career_interests}</p>
                      </div>

                      <div>
                        <span className="font-semibold text-charcoal block">Skills Mentee Wants to Develop:</span>
                        <p>{m.skills_to_develop}</p>
                      </div>

                      <div>
                        <span className="font-semibold text-charcoal block">Mentoring Objectives / Questions:</span>
                        <p className="italic">{m.mentoring_goals}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-platinum-200 flex items-center justify-between text-[11px] text-mutedGrey">
                      <span>Preferred Mode: {m.preferred_meeting_mode}</span>
                      <span>Assigned: {m.assigned_at?.split(' ')[0] || 'Active'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Student Feedback Received Subsection (Feature 5) */}
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-3">
                <div>
                  <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                    <span>Mentee Experience Ratings & Feedback</span>
                  </h3>
                  <p className="text-xs text-secondary-grey">
                    Reviews submitted by your assigned student mentees regarding your guidance and mentorship.
                  </p>
                </div>
                <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1 rounded-full">
                  {feedbackList.length} Reviews Received
                </span>
              </div>

              {feedbackList.length === 0 ? (
                <div className="p-8 text-center bg-platinum-50 rounded-xl border border-dashed border-platinum-300 text-xs text-secondary-grey">
                  No mentorship feedback received yet. Your assigned students can submit ratings directly from their Student Portal.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {feedbackList.map((fb) => (
                    <div key={fb.id} className="p-4 bg-platinum-50 rounded-xl border border-platinum-200 space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="font-bold text-sm text-charcoal">{fb.student_name}</span>
                          <span className="block text-[11px] text-mutedGrey">{fb.student_department} • Roll: {fb.student_roll}</span>
                        </div>
                        <div className="flex items-center space-x-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= fb.rating
                                  ? 'text-amber-500 fill-amber-400'
                                  : 'text-platinum-300'
                              }`}
                            />
                          ))}
                          <span className="text-xs font-bold text-charcoal ml-1">{fb.rating}/5</span>
                        </div>
                      </div>
                      {fb.comment ? (
                        <p className="text-xs text-secondary-grey italic bg-white p-2.5 rounded-lg border border-platinum-200">
                          "{fb.comment}"
                        </p>
                      ) : (
                        <p className="text-[11px] text-mutedGrey italic">
                          Rating provided without written comment.
                        </p>
                      )}
                      <div className="text-[10px] text-mutedGrey pt-1 border-t border-platinum-200">
                        Submitted: {new Date(fb.updated_at || fb.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SESSIONS */}
        {activeTab === 'sessions' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-charcoal">All Mentoring Sessions</h2>
            
            {dashboardData?.recentSessions?.length === 0 ? (
              <div className="college-card p-12 text-center border border-platinum-300">
                <Calendar className="w-10 h-10 text-mutedGrey mx-auto mb-2" />
                <h3 className="font-bold text-base text-charcoal">No past sessions recorded</h3>
              </div>
            ) : (
              <div className="space-y-3">
                {dashboardData?.recentSessions?.map((s) => (
                  <div key={s.id} className="college-card p-5 border border-platinum-300 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-charcoal">{s.student_name}</span>
                        <span className="text-mutedGrey">• {s.session_date}</span>
                        <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Completed
                        </span>
                      </div>
                      {s.feedback_rating && (
                        <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 text-amber-600" />
                          <span>Student Rating: {s.feedback_rating}/5</span>
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-sm text-charcoal">{s.session_topic}</h4>
                    {s.feedback_text && (
                      <p className="text-xs text-secondary-grey italic bg-lavender-50 p-2.5 rounded border border-lavender-200">
                        "Student Feedback: {s.feedback_text}"
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: MY PROFILE */}
        {activeTab === 'profile' && (
          <div className="college-card p-6 sm:p-8 border border-platinum-300 max-w-3xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-platinum-200 pb-4">
              <div>
                <h3 className="font-bold text-base text-charcoal">
                  My Alumni & Professional Profile
                </h3>
                <p className="text-xs text-secondary-grey mt-0.5">
                  Manage your current employment status, professional role, skills, and public LinkedIn profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingProfile(!isEditingProfile)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  isEditingProfile
                    ? 'bg-platinum-200 hover:bg-platinum-300 text-charcoal'
                    : 'bg-mocha-500 hover:bg-mocha-600 text-white'
                }`}
              >
                {isEditingProfile ? 'Cancel Editing' : 'Edit Profile'}
              </button>
            </div>

            {/* Read-only Institutional Identifiers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-platinum-100 p-4 rounded-xl border border-platinum-200 text-xs">
              <div>
                <span className="text-[10px] text-secondary-grey uppercase font-bold block">Alumni ID</span>
                <span className="font-bold text-charcoal font-mono">{dashboardData?.mentor?.profile?.alumni_id || 'ALM-VERIFIED'}</span>
              </div>
              <div>
                <span className="text-[10px] text-secondary-grey uppercase font-bold block">Department</span>
                <span className="font-bold text-charcoal">{dashboardData?.mentor?.profile?.department || 'Engineering'}</span>
              </div>
              <div>
                <span className="text-[10px] text-secondary-grey uppercase font-bold block">Graduation Year</span>
                <span className="font-bold text-charcoal">Class of {dashboardData?.mentor?.profile?.graduation_year || '-'}</span>
              </div>
            </div>

            {isEditingProfile ? (
              /* EDIT PROFILE FORM */
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Employment Status</label>
                    <select
                      value={profileForm.employment_status}
                      onChange={(e) => setProfileForm({ ...profileForm, employment_status: e.target.value })}
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    >
                      <option value="Employed Full-time">Employed Full-time</option>
                      <option value="Self-Employed / Entrepreneur">Self-Employed / Entrepreneur</option>
                      <option value="Higher Studies / Research">Higher Studies / Research</option>
                      <option value="Freelancer / Consultant">Freelancer / Consultant</option>
                      <option value="Seeking Opportunities">Seeking Opportunities</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Company / Organization</label>
                    <input
                      type="text"
                      value={profileForm.company}
                      onChange={(e) => setProfileForm({ ...profileForm, company: e.target.value })}
                      placeholder="e.g. Google / Microsoft / Startup"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Job Role / Designation</label>
                    <input
                      type="text"
                      value={profileForm.job_role}
                      onChange={(e) => setProfileForm({ ...profileForm, job_role: e.target.value })}
                      placeholder="e.g. Senior Software Architect"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Industry / Domain</label>
                    <input
                      type="text"
                      value={profileForm.industry}
                      onChange={(e) => setProfileForm({ ...profileForm, industry: e.target.value })}
                      placeholder="e.g. Cloud Computing / AI / VLSI"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Years of Experience</label>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={profileForm.years_of_experience}
                      onChange={(e) => setProfileForm({ ...profileForm, years_of_experience: e.target.value })}
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">LinkedIn Profile URL</label>
                    <input
                      type="url"
                      value={profileForm.linkedin_url}
                      onChange={(e) => setProfileForm({ ...profileForm, linkedin_url: e.target.value })}
                      placeholder="https://linkedin.com/in/username"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-charcoal mb-1">Areas of Expertise & Skills (comma-separated)</label>
                    <input
                      type="text"
                      value={profileForm.areas_of_expertise}
                      onChange={(e) => setProfileForm({ ...profileForm, areas_of_expertise: e.target.value })}
                      placeholder="e.g. Distributed Systems, Kubernetes, Go, System Design"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Mentoring Topics</label>
                    <input
                      type="text"
                      value={profileForm.preferred_mentoring_topics}
                      onChange={(e) => setProfileForm({ ...profileForm, preferred_mentoring_topics: e.target.value })}
                      placeholder="e.g. Technical Interviews, Resume Review, Open Source Contribution"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Meeting Mode</label>
                    <select
                      value={profileForm.preferred_meeting_mode}
                      onChange={(e) => setProfileForm({ ...profileForm, preferred_meeting_mode: e.target.value })}
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    >
                      <option value="Hybrid">Hybrid (Online & In-Person)</option>
                      <option value="Online">Online / Video Call</option>
                      <option value="In-Person">In-Person on Campus</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">
                      Personal Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={profileForm.personal_email}
                      onChange={(e) => setProfileForm({ ...profileForm, personal_email: e.target.value })}
                      placeholder="e.g. personal@gmail.com"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                    <p className="text-[10px] text-mocha-700 mt-1">
                      Primary email: Student match request notifications are delivered here.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">
                      Professional / Work Email <span className="text-secondary-grey font-normal">(optional)</span>
                    </label>
                    <input
                      type="email"
                      value={profileForm.professional_email}
                      onChange={(e) => setProfileForm({ ...profileForm, professional_email: e.target.value })}
                      placeholder="e.g. work@company.com"
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                    <p className="text-[10px] text-secondary-grey mt-1">
                      Optional company or corporate email for alumni records.
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-charcoal mb-1">Professional Bio / Guidance Summary</label>
                    <textarea
                      rows={3}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                      placeholder="Briefly describe your career background and what students can learn from you..."
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-3 border-t border-platinum-200">
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(false)}
                    className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
                  >
                    {profileSaving ? 'Saving...' : 'Save Profile Details'}
                  </button>
                </div>
              </form>
            ) : (
              /* VIEW PROFILE CARDS */
              <div className="space-y-4 text-xs">
                {/* Contact & Notification Emails Card */}
                <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                  <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Contact & Notification Emails</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
                    <div className="bg-white p-2.5 rounded-lg border border-platinum-200">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[10px] font-semibold text-mutedGrey uppercase">Personal Email</span>
                        <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">Primary Notification</span>
                      </div>
                      <span className="font-semibold text-charcoal text-xs">
                        {dashboardData?.mentor?.profile?.personal_email || <span className="text-red-600 italic">Not provided (Required)</span>}
                      </span>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-platinum-200">
                      <span className="text-[10px] font-semibold text-mutedGrey uppercase block mb-0.5">Professional / Work Email</span>
                      <span className="text-charcoal text-xs">
                        {dashboardData?.mentor?.profile?.professional_email || <span className="text-mutedGrey italic">Not provided (Optional)</span>}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                    <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Employment Status</span>
                    <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                      {dashboardData?.mentor?.profile?.employment_status || 'Employed Full-time'}
                    </span>
                  </div>

                  <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                    <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Current Organization & Role</span>
                    <p className="font-bold text-charcoal text-sm">
                      {dashboardData?.mentor?.profile?.company || 'Not Specified'}
                    </p>
                    <p className="text-secondary-grey">{dashboardData?.mentor?.profile?.job_role || 'Alumnus Mentor'}</p>
                  </div>

                  <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                    <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Industry & Experience</span>
                    <p className="font-semibold text-charcoal">
                      {dashboardData?.mentor?.profile?.industry || 'Engineering'}
                    </p>
                    <p className="text-secondary-grey">{dashboardData?.mentor?.profile?.years_of_experience || 0} years in industry</p>
                  </div>

                  <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                    <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">LinkedIn Profile</span>
                    {dashboardData?.mentor?.profile?.linkedin_url ? (
                      <a
                        href={dashboardData.mentor.profile.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-mocha-600 hover:text-mocha-800 flex items-center space-x-1"
                      >
                        <span className="truncate">{dashboardData.mentor.profile.linkedin_url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-mutedGrey italic">Not provided yet</span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                  <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Areas of Expertise & Skills</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {dashboardData?.mentor?.profile?.areas_of_expertise ? (
                      dashboardData.mentor.profile.areas_of_expertise.split(',').map((skill, idx) => (
                        <span key={idx} className="px-2.5 py-1 bg-white border border-platinum-300 rounded text-[11px] font-medium text-charcoal">
                          {skill.trim()}
                        </span>
                      ))
                    ) : (
                      <span className="text-mutedGrey italic">No specific skills listed yet</span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                  <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Preferred Mentoring Topics</span>
                  <p className="text-charcoal mt-1">
                    {dashboardData?.mentor?.profile?.preferred_mentoring_topics || 'General engineering guidance, career preparation, and technical growth.'}
                  </p>
                </div>

                <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200">
                  <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Professional Bio</span>
                  <p className="text-charcoal whitespace-pre-line mt-1">
                    {dashboardData?.mentor?.profile?.bio || 'College alumnus mentor.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'availability' && (
          <div className="college-card p-6 sm:p-8 border border-platinum-300 max-w-xl">
            <h2 className="text-lg font-bold text-charcoal mb-4">Manage Availability Schedule</h2>
            <form onSubmit={handleUpdateAvailability} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Mentoring Day(s) *
                </label>
                <select
                  value={scheduleDay}
                  onChange={(e) => setScheduleDay(e.target.value)}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 font-medium text-charcoal mb-3"
                >
                  <option value="Saturdays">Saturdays</option>
                  <option value="Sundays">Sundays</option>
                  <option value="Weekends (Sat & Sun)">Weekends (Sat & Sun)</option>
                  <option value="Fridays & Saturdays">Fridays & Saturdays</option>
                  <option value="Weekday Evenings">Weekday Evenings</option>
                  <option value="Monday - Friday">Monday - Friday</option>
                </select>

                <TimeRangePicker12Hour
                  fromLabel="From Time *"
                  toLabel="To Time *"
                  startTime={scheduleStartTime}
                  endTime={scheduleEndTime}
                  onStartTimeChange={setScheduleStartTime}
                  onEndTimeChange={setScheduleEndTime}
                />

                <p className="text-[11px] text-mutedGrey mt-2">
                  Preview: <span className="font-semibold text-mocha-700 bg-lavender-100 px-2 py-0.5 rounded">{scheduleDay} {scheduleStartTime} - {scheduleEndTime}</span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Default Virtual Meeting Link (Google Meet / Microsoft Teams / Zoom)
                </label>
                <input
                  type="url"
                  placeholder="https://meet.google.com/xyz-abc"
                  value={availabilityForm.meeting_link}
                  onChange={(e) => setAvailabilityForm({ ...availabilityForm, meeting_link: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <button
                type="submit"
                className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-xs transition"
              >
                Save Availability Settings
              </button>
            </form>
          </div>
        )}

      </main>

      {/* MODAL 1: Complete Session & Record Notes */}
      {completeModalOpen && selectedSessionForComplete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Record Session Completion</h3>
              <button onClick={() => setCompleteModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleCompleteSession} className="p-6 space-y-4">
              <div className="bg-platinum-100 p-3 rounded-lg border border-platinum-200 text-xs">
                <span className="text-mutedGrey font-medium block">Mentee: {selectedSessionForComplete.student_name}</span>
                <span className="font-bold text-charcoal block mt-0.5">{selectedSessionForComplete.session_topic}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Mentor Evaluation & Discussion Notes *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Record key observations, technical strengths demonstrated, and areas for improvement..."
                  value={completeForm.mentor_notes}
                  onChange={(e) => setCompleteForm({ ...completeForm, mentor_notes: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Follow-Up Action Items for Student</label>
                <textarea
                  rows={2}
                  placeholder="e.g. 1. Refactor Dockerfile; 2. Solve 10 dynamic programming problems"
                  value={completeForm.action_items}
                  onChange={(e) => setCompleteForm({ ...completeForm, action_items: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setCompleteModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg"
                >
                  Complete & Save Notes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Decline Session */}
      {declineModalOpen && selectedSessionForDecline && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-red-700 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Decline Session Request</h3>
              <button onClick={() => setDeclineModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-secondary-grey leading-relaxed">
                Please provide a polite reason to inform your mentee why you cannot accommodate this specific time slot:
              </p>
              <textarea
                rows={3}
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="e.g. Prior travel commitment. Please propose a time next Saturday."
                className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
              ></textarea>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  onClick={() => setDeclineModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleRespondSession(selectedSessionForDecline.id, 'decline', declineReason)}
                  className="px-4 py-1.5 text-xs bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg"
                >
                  Confirm Decline
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Share Resource */}
      {resourceModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Share Resource with Mentees</h3>
              <button onClick={() => setResourceModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleShareResource} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. System Design Case Studies PDF"
                  value={resourceForm.title}
                  onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Category</label>
                <select
                  value={resourceForm.category}
                  onChange={(e) => setResourceForm({ ...resourceForm, category: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                >
                  <option value="Technical Skills">Technical Skills</option>
                  <option value="Career Planning">Career Planning</option>
                  <option value="Resume & Interviews">Resume & Interviews</option>
                  <option value="Higher Studies">Higher Studies</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">URL / Link *</label>
                <input
                  type="url"
                  required
                  placeholder="https://github.com/..."
                  value={resourceForm.url}
                  onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Brief Description *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Explain why this resource is valuable..."
                  value={resourceForm.description}
                  onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setResourceModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg"
                >
                  Share Material
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
