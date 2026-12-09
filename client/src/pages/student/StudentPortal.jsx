import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { 
  User, Calendar, Clock, Target, BookOpen, Bell, CheckCircle2, 
  AlertCircle, Plus, Star, MapPin, ExternalLink, ShieldCheck, 
  ArrowRight, X, Edit3, Trash2, Search, XCircle, RefreshCw,
  LayoutDashboard, Menu, LogOut, GraduationCap, Briefcase, Sliders
} from 'lucide-react';
import CalendarDatePicker from '../../components/CalendarDatePicker';
import TimeRangePicker12Hour from '../../components/TimeRangePicker12Hour';
import { parse12HourTime, timeToMinutes } from '../../components/TimePicker12Hour';

export default function StudentPortal() {
  const { user, token, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'sessions' | 'goals' | 'resources' | 'profile' | 'requests'
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Modals
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [selectedSessionForFeedback, setSelectedSessionForFeedback] = useState(null);

  // Form states
  const [sessionForm, setSessionForm] = useState({
    session_topic: '',
    session_date: '',
    start_time: '10:00 AM',
    end_time: '11:00 AM',
    meeting_mode: 'Online',
    agenda: ''
  });

  const [feedbackForm, setFeedbackForm] = useState({
    rating: 5,
    feedback_text: '',
    key_takeaways: ''
  });

  const [goalForm, setGoalForm] = useState({
    title: '',
    category: 'Technical Skills',
    target_date: ''
  });

  const [profileForm, setProfileForm] = useState({
    phone: '',
    personal_email: '',
    career_interests: '',
    skills_to_develop: '',
    mentoring_goals: '',
    preferred_language: 'English',
    preferred_meeting_mode: 'Hybrid'
  });

  // Resources state
  const [studentResources, setStudentResources] = useState([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourceSearch, setResourceSearch] = useState('');
  const [resourceCategory, setResourceCategory] = useState('all');

  // Resubmit Profile state
  const [resubmitModalOpen, setResubmitModalOpen] = useState(false);
  const [resubmitForm, setResubmitForm] = useState({
    student_id: '',
    department: 'Computer Science & Engineering',
    academic_year: '3rd Year',
    section: 'A',
    phone: '',
    personal_email: '',
    career_interests: '',
    skills_to_develop: '',
    mentoring_goals: ''
  });
  const [resubmitting, setResubmitting] = useState(false);

  // Centralized Departments state (Feature 2)
  const [departments, setDepartments] = useState([]);

  // Mentor Change Request state (Feature 4)
  const [changeRequest, setChangeRequest] = useState(null);
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [changeReason, setChangeReason] = useState('Communication difficulties');
  const [changeDetails, setChangeDetails] = useState('');
  const [changeSubmitting, setChangeSubmitting] = useState(false);
  const [changeCancelling, setChangeCancelling] = useState(false);

  // Mentor Feedback state (Feature 5)
  const [mentorFeedback, setMentorFeedback] = useState(null);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [isEditingFeedback, setIsEditingFeedback] = useState(false);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Unread notification counts for sidebar badges
  const [notificationCounts, setNotificationCounts] = useState({
    overview: 0,
    requests: 0,
    sessions: 0,
    goals: 0,
    resources: 0,
    profile: 0
  });

  const fetchNotificationCounts = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/student/notification-counts'), {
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
      const res = await fetch(apiUrl('/api/student/notifications/mark-seen'), {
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
    fetchDepartments();
    fetchMentorChangeRequest();
    fetchMentorFeedback();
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

  useEffect(() => {
    if (activeTab === 'resources') {
      fetchStudentResources();
    }
  }, [activeTab, resourceCategory, resourceSearch]);

  const fetchStudentResources = async () => {
    if (!token) return;
    setResourcesLoading(true);
    try {
      let url = '/api/student/resources';
      const params = new URLSearchParams();
      if (resourceCategory && resourceCategory !== 'all') params.append('category', resourceCategory);
      if (resourceSearch && resourceSearch.trim()) params.append('search', resourceSearch.trim());
      if (params.toString()) url += `?${params.toString()}`;

      const res = await fetch(apiUrl(url), { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setStudentResources(data.resources || []);
      }
    } catch (err) {
      console.error('Failed to load student resources:', err);
    } finally {
      setResourcesLoading(false);
    }
  };

  const handleResubmitVerification = async (e) => {
    e.preventDefault();
    setResubmitting(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/student/resubmit-verification'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(resubmitForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Student profile details updated and resubmitted for faculty verification!');
      setResubmitModalOpen(false);
      refreshUser();
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to resubmit profile.');
    } finally {
      setResubmitting(false);
    }
  };

  const fetchDashboard = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/student/dashboard'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDashboardData(data);
        if (data.notificationCounts) setNotificationCounts(data.notificationCounts);
        if (data.student && data.student.profile) {
          const p = data.student.profile;
          setProfileForm({
            phone: p.phone || '',
            personal_email: p.personal_email || '',
            career_interests: p.career_interests || '',
            skills_to_develop: p.skills_to_develop || '',
            mentoring_goals: p.mentoring_goals || '',
            preferred_language: p.preferred_language || 'English',
            preferred_meeting_mode: p.preferred_meeting_mode || 'Hybrid'
          });
          setResubmitForm({
            student_id: p.student_id || '',
            department: p.department || 'Computer Science & Engineering',
            academic_year: p.academic_year || '3rd Year',
            section: p.section || 'A',
            phone: p.phone || '',
            personal_email: p.personal_email || '',
            career_interests: p.career_interests || '',
            skills_to_develop: p.skills_to_develop || '',
            mentoring_goals: p.mentoring_goals || ''
          });
        }
      }
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await fetch(apiUrl('/api/departments'));
      if (res.ok) {
        const data = await res.json();
        setDepartments(data.departments || []);
      }
    } catch (err) {
      console.error('Failed to load departments:', err);
    }
  };

  const fetchMentorChangeRequest = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/student/mentor-change-requests/current'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChangeRequest(data.changeRequest || null);
      }
    } catch (err) {
      console.error('Failed to load mentor change request:', err);
    }
  };

  const fetchMentorFeedback = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/student/mentor-feedback'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMentorFeedback(data.feedback || null);
        if (data.feedback) {
          setFeedbackRating(data.feedback.rating);
          setFeedbackComment(data.feedback.comment || '');
        }
      }
    } catch (err) {
      console.error('Failed to load mentor feedback:', err);
    }
  };

  const handleSubmitChangeRequest = async (e) => {
    e.preventDefault();
    setChangeSubmitting(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/student/mentor-change-requests'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          reason: changeReason,
          additional_details: changeDetails
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage('Mentor change request submitted successfully!');
      setChangeModalOpen(false);
      setChangeDetails('');
      fetchMentorChangeRequest();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to submit mentor change request.');
    } finally {
      setChangeSubmitting(false);
    }
  };

  const handleCancelChangeRequest = async () => {
    if (!changeRequest) return;
    if (!window.confirm('Are you sure you want to cancel your mentor change request?')) return;
    setChangeCancelling(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/student/mentor-change-requests/${changeRequest.id}/cancel`), {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage('Mentor change request has been cancelled.');
      fetchMentorChangeRequest();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to cancel request.');
    } finally {
      setChangeCancelling(false);
    }
  };

  const handleSubmitMentorFeedback = async (e) => {
    e.preventDefault();
    setSubmittingFeedback(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/student/mentor-feedback'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          rating: feedbackRating,
          comment: feedbackComment
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage(data.message || 'Feedback saved successfully!');
      setIsEditingFeedback(false);
      fetchMentorFeedback();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to submit feedback.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleRequestSession = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    if (!sessionForm.session_date) {
      setErrorMessage('Please select a session date.');
      return;
    }

    const startP = parse12HourTime(sessionForm.start_time);
    const endP = parse12HourTime(sessionForm.end_time);
    const startM = timeToMinutes(startP.hour, startP.minute, startP.period);
    const endM = timeToMinutes(endP.hour, endP.minute, endP.period);
    if (endM <= startM) {
      setErrorMessage('End time must be later than start time.');
      return;
    }

    try {
      const res = await fetch(apiUrl('/api/student/sessions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(sessionForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Session requested successfully! Your mentor has been notified.');
      setSessionModalOpen(false);
      setSessionForm({
        session_topic: '',
        session_date: '',
        start_time: '10:00 AM',
        end_time: '11:00 AM',
        meeting_mode: 'Online',
        agenda: ''
      });
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleCancelSession = async (sessionId) => {
    if (!window.confirm('Are you sure you want to cancel this scheduled session?')) return;
    try {
      const res = await fetch(apiUrl(`/api/student/sessions/${sessionId}/cancel`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reason: 'Cancelled by student request' })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      setStatusMessage('Session cancelled.');
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/student/sessions/${selectedSessionForFeedback.id}/feedback`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(feedbackForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Thank you! Your feedback has been recorded.');
      setFeedbackModalOpen(false);
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(apiUrl('/api/student/goals'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(goalForm)
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      setGoalModalOpen(false);
      setGoalForm({ title: '', category: 'Technical Skills', target_date: '' });
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleUpdateGoalProgress = async (goalId, newProgress) => {
    try {
      await fetch(apiUrl(`/api/student/goals/${goalId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ progress_percentage: newProgress })
      });
      fetchDashboard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteGoal = async (goalId) => {
    try {
      await fetch(apiUrl(`/api/student/goals/${goalId}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDashboard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    try {
      const res = await fetch(apiUrl('/api/student/profile'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(profileForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage('Profile details updated successfully!');
      refreshUser();
      fetchDashboard();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  useEffect(() => {
    if (dashboardData && !dashboardData.mentorAssignmentPending && dashboardData.assignedMentor && activeTab === 'requests') {
      setActiveTab('overview');
    }
  }, [dashboardData, activeTab]);

  if (loading) {
    return (
      <div className="min-h-screen bg-platinum-200 py-20 text-center">
        <div className="w-10 h-10 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-sm text-secondary-grey font-medium">Loading Student Mentee Portal...</p>
      </div>
    );
  }

  const mentor = dashboardData ? dashboardData.assignedMentor : null;
  const isPending = dashboardData ? dashboardData.mentorAssignmentPending : true;
  const hasActiveMentor = Boolean(mentor && !isPending);

  // Dynamic navigation items matching Admin Portal design standard with live unread notification badges
  const navItems = [
    {
      id: 'overview',
      label: 'Student Overview',
      icon: LayoutDashboard,
      badge: notificationCounts.overview > 0 ? notificationCounts.overview : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'overview',
      onClick: () => {
        setActiveTab('overview');
        markSectionSeen('overview');
      }
    },
    ...(!hasActiveMentor ? [{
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
    }] : []),
    {
      id: 'sessions',
      label: 'Mentoring Sessions',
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
      id: 'goals',
      label: 'Personal Goals',
      icon: Target,
      badge: notificationCounts.goals > 0 ? notificationCounts.goals : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'goals',
      onClick: () => {
        setActiveTab('goals');
        markSectionSeen('goals');
      }
    },
    {
      id: 'resources',
      label: 'Learning Resources',
      icon: BookOpen,
      badge: notificationCounts.resources > 0 ? notificationCounts.resources : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'resources',
      onClick: () => {
        setActiveTab('resources');
        markSectionSeen('resources');
      }
    },
    {
      id: 'profile',
      label: 'My Profile & Preferences',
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
              <GraduationCap className="w-5 h-5 text-lavender-300" />
              <span className="font-bold text-sm text-white">Student Navigation</span>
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
          {/* Student Header Badge inside Sidebar */}
          <div className="p-3 bg-mocha-700/70 rounded-xl border border-white/10 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-mocha-800 border border-white/20 flex items-center justify-center text-lavender-300 shrink-0 shadow-xs">
              <GraduationCap className="w-5 h-5 text-lavender-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-white truncate block">Student Portal</span>
                <span className="text-[9px] bg-lavender-300 text-mocha-900 font-extrabold px-1.5 py-0.2 rounded uppercase">
                  Mentee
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
              <GraduationCap className="w-4 h-4 text-lavender-300" />
            </div>
            <div>
              <span className="text-xs font-bold text-charcoal block leading-tight">Student Portal</span>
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
                  <GraduationCap className="w-6 h-6 text-lavender-300" />
                </div>
                <div>
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-charcoal leading-tight">
                      {user.name}
                    </h1>
                    <span className="text-[10px] bg-lavender-300 text-mocha-900 font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                      Student Mentee
                    </span>
                    {user.profile?.verification_status && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        user.profile.verification_status === 'Verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : user.profile.verification_status === 'Rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {user.profile.verification_status}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    {user.profile ? user.profile.department : 'Engineering'} • {user.profile ? user.profile.academic_year : 'Undergraduate'} • Section {user.profile?.section || 'A'} • Roll No: {user.profile ? user.profile.student_id : 'STU-000'}
                  </p>
                  <div className="text-[11px] text-mutedGrey mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>College: <strong className="text-charcoal font-medium">{user.email}</strong></span>
                    <span>Personal: <strong className="text-charcoal font-medium">{user.profile?.personal_email || 'Not provided'}</strong></span>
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
                {!isPending && (
                  <button
                    onClick={() => setSessionModalOpen(true)}
                    className="bg-mocha-600 hover:bg-mocha-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition shadow-xs flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-lavender-300" />
                    <span>Request Session</span>
                  </button>
                )}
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
              {/* Card 1: Primary Mentor Status */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Assigned Mentor</span>
                  <span className="text-xl sm:text-2xl font-extrabold text-charcoal mt-1 block truncate max-w-[150px]">
                    {mentor ? mentor.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1') : 'Pending'}
                  </span>
                  <span className="text-[11px] text-mocha-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span className="truncate">{mentor ? mentor.mentor_company || 'Active match' : 'Coordinator review'}</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-mocha-50 text-mocha-700 flex items-center justify-center shrink-0 border border-mocha-100">
                  <Briefcase className="w-6 h-6 text-mocha-600" />
                </div>
              </div>

              {/* Card 2: Upcoming Sessions */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Upcoming Sessions</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {dashboardData?.recentSessions?.filter(s => s.status === 'Scheduled').length || 0}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{dashboardData?.recentSessions?.length || 0} total scheduled</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-lavender-100 text-mocha-900 flex items-center justify-center shrink-0 border border-lavender-200">
                  <Calendar className="w-6 h-6 text-mocha-700" />
                </div>
              </div>

              {/* Card 3: Personal Goals */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Personal Goals</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {dashboardData?.goals?.length || 0}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{dashboardData?.goals?.filter(g => g.status === 'Completed').length || 0} milestones reached</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                  <Target className="w-6 h-6 text-emerald-600" />
                </div>
              </div>

              {/* Card 4: Mentor Feedback */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Mentorship Rating</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {mentorFeedback ? `${mentorFeedback.rating}/5 ★` : (hasActiveMentor ? 'Awaiting' : 'N/A')}
                  </span>
                  <span className="text-[11px] text-amber-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{mentorFeedback ? 'Feedback submitted' : (hasActiveMentor ? 'Share your feedback' : 'No active mentor')}</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-100">
                  <Star className="w-6 h-6 text-amber-500 fill-amber-400" />
                </div>
              </div>
            </div>

            {/* Verification Status Banners */}
            {user.profile?.verification_status === 'Pending' && (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-start justify-between gap-3 text-xs text-amber-900 shadow-xs">
                <div className="flex items-start space-x-3">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-amber-900">Faculty Verification In Progress</h4>
                    <p className="mt-0.5 text-amber-800 leading-relaxed">
                      Your student registration is pending official verification by your department faculty coordinator. Mentor match requests will be unlocked once your record is verified.
                    </p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 bg-amber-200 text-amber-900 font-bold rounded-full text-[11px] uppercase tracking-wider">
                  Verification Pending
                </span>
              </div>
            )}

            {user.profile?.verification_status === 'Needs Review' && (
              <div className="p-4 bg-blue-50 border border-blue-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-900 shadow-xs">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-blue-900">Profile Details Require Review</h4>
                    <p className="mt-0.5 text-blue-800 leading-relaxed">
                      Your department faculty coordinator requested that you review and update your registered details. Please review your details and click Update & Resubmit.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setResubmitModalOpen(true)}
                  className="shrink-0 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition shadow-xs"
                >
                  Update & Resubmit Profile
                </button>
              </div>
            )}

            {user.profile?.verification_status === 'Rejected' && (
              <div className="p-4 bg-red-50 border border-red-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900 shadow-xs">
                <div className="flex items-start space-x-3">
                  <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-red-900">Enrollment Verification Not Approved</h4>
                    <p className="mt-0.5 text-red-800 leading-relaxed">
                      <strong>Reason:</strong> {user.profile?.rejection_reason || 'Department enrollment records could not be verified.'}
                    </p>
                    <p className="mt-1 text-red-700">
                      Please correct your student ID, department, academic year, or section and resubmit for faculty approval.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setResubmitModalOpen(true)}
                  className="shrink-0 px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white font-bold rounded-lg text-xs transition shadow-xs"
                >
                  Correct Details & Resubmit
                </button>
              </div>
            )}
            
            {/* Primary Mentor Assignment Status Card */}
            {isPending ? (
              <div className="college-card p-6 border-l-4 border-l-amber-500 border border-platinum-300 bg-amber-50/50">
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-amber-100 rounded-lg text-amber-800 shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-bold text-base text-charcoal">Mentor Assignment Status</h3>
                    <p className="text-sm text-secondary-grey font-medium leading-relaxed">
                      "Your mentor assignment is pending. The coordinator will update you once a mentor is assigned."
                    </p>
                    <p className="text-xs text-mutedGrey pt-1">
                      Our Program Administrator reviews new student cohorts and matches mentors based on shared engineering discipline, target skills, and meeting preferences. You will receive an on-portal notification as soon as your match is finalized.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="college-card p-6 border border-platinum-300">
                <div className="flex items-center justify-between mb-4 border-b border-platinum-200 pb-3">
                  <span className="text-xs uppercase tracking-wider font-bold text-mocha-600 flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Your Assigned Primary Mentor</span>
                  </span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Active Match</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                  
                  {/* Mentor Info */}
                  <div className="md:col-span-2 space-y-3">
                    <div className="flex items-start space-x-4">
                      <div className="w-14 h-14 rounded-2xl bg-lavender-100 flex items-center justify-center text-mocha-600 font-bold text-xl border border-lavender-300 shrink-0">
                        {mentor.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1').charAt(0)}
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-charcoal">
                          {mentor.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                        </h2>
                        <p className="text-xs font-semibold text-mocha-600">
                          {mentor.mentor_job_role} • <span className="text-charcoal font-bold">{mentor.mentor_company}</span>
                        </p>
                        <p className="text-[11px] text-mutedGrey mt-0.5">
                          {mentor.mentor_department} (Batch '{String(mentor.mentor_grad_year).slice(-2)})
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-secondary-grey leading-relaxed">
                      {mentor.mentor_bio}
                    </p>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-mutedGrey tracking-wider block mb-1">
                        Specialized Guidance Areas
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {mentor.mentor_expertise.split(',').map((tag, i) => (
                          <span
                            key={i}
                            className="text-[11px] bg-lavender-100 text-mocha-900 font-medium px-2 py-0.5 rounded border border-lavender-200"
                          >
                            {tag.trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Availability & Actions */}
                  <div className="bg-platinum-100 p-4 rounded-xl border border-platinum-200 space-y-3">
                    <h4 className="text-xs font-bold text-charcoal uppercase tracking-wider">
                      Mentor Availability
                    </h4>
                    <div className="space-y-1.5 text-xs text-secondary-grey">
                      <div className="flex items-center space-x-2">
                        <Clock className="w-3.5 h-3.5 text-mocha-500 shrink-0" />
                        <span>{mentor.mentor_availability || 'Flexible on weekends'}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-3.5 h-3.5 text-mocha-500 shrink-0" />
                        <span>{mentor.mentor_meeting_mode} Sessions</span>
                      </div>
                    </div>

                    <button
                      onClick={() => setSessionModalOpen(true)}
                      className="w-full text-center bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs py-2 rounded-lg shadow-xs transition"
                    >
                      Schedule Mentoring Session →
                    </button>

                    {/* Mentor Change Request Actions / Status (Feature 4) */}
                    {changeRequest && changeRequest.status === 'Pending' ? (
                      <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs space-y-2 mt-2">
                        <div className="flex items-center space-x-1.5 text-amber-900 font-bold">
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Change Request Pending</span>
                        </div>
                        <p className="text-[11px] text-amber-900 leading-tight">
                          <span className="font-semibold">Reason:</span> {changeRequest.reason}
                        </p>
                        {changeRequest.additional_details && (
                          <p className="text-[10px] text-secondary-grey italic line-clamp-2">
                            "{changeRequest.additional_details}"
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={handleCancelChangeRequest}
                          disabled={changeCancelling}
                          className="w-full text-center text-[11px] font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 py-1.5 rounded transition border border-amber-300"
                        >
                          {changeCancelling ? 'Cancelling...' : 'Cancel Request'}
                        </button>
                      </div>
                    ) : changeRequest && changeRequest.status === 'Rejected' ? (
                      <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs space-y-1.5 mt-2">
                        <div className="flex items-center space-x-1 text-red-800 font-bold">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Change Request Declined</span>
                        </div>
                        {changeRequest.response_notes && (
                          <p className="text-[11px] text-red-700 italic">
                            {changeRequest.response_notes}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => setChangeModalOpen(true)}
                          className="w-full text-center text-[11px] font-semibold text-mocha-700 bg-white hover:bg-platinum-100 py-1.5 rounded transition border border-platinum-300"
                        >
                          Submit New Request
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setChangeModalOpen(true)}
                        className="w-full text-center bg-white hover:bg-platinum-200 text-charcoal font-semibold text-xs py-2 rounded-lg border border-platinum-300 transition flex items-center justify-center space-x-1.5 shadow-2xs mt-2"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-mocha-600" />
                        <span>Request Mentor Change</span>
                      </button>
                    )}
                  </div>

                </div>

                {/* Mentor Feedback & Rating Subsection (Feature 5) */}
                <div className="mt-6 pt-5 border-t border-platinum-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-xs font-bold text-charcoal uppercase tracking-wider flex items-center space-x-1.5">
                        <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                        <span>Mentor Feedback & Experience</span>
                      </h4>
                      <p className="text-[11px] text-secondary-grey">
                        Rate your ongoing mentorship with {mentor.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}. Your feedback helps maintain high mentoring standards.
                      </p>
                    </div>
                    {mentorFeedback && !isEditingFeedback && (
                      <button
                        type="button"
                        onClick={() => setIsEditingFeedback(true)}
                        className="text-[11px] font-semibold text-mocha-700 hover:text-mocha-900 border border-platinum-300 px-2.5 py-1 rounded bg-white hover:bg-platinum-50 transition self-start sm:self-auto flex items-center space-x-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Update Feedback</span>
                      </button>
                    )}
                  </div>

                  {mentorFeedback && !isEditingFeedback ? (
                    <div className="bg-platinum-50 p-4 rounded-xl border border-platinum-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-4 h-4 ${
                                star <= mentorFeedback.rating
                                  ? 'text-amber-500 fill-amber-400'
                                  : 'text-platinum-300'
                              }`}
                            />
                          ))}
                          <span className="text-xs font-bold text-charcoal ml-2">
                            {mentorFeedback.rating} / 5 Stars
                          </span>
                        </div>
                        {mentorFeedback.comment ? (
                          <p className="text-xs text-secondary-grey italic pt-1">
                            "{mentorFeedback.comment}"
                          </p>
                        ) : (
                          <p className="text-[11px] text-mutedGrey italic pt-0.5">
                            No additional comment provided.
                          </p>
                        )}
                      </div>
                      <div className="text-[10px] text-mutedGrey whitespace-nowrap">
                        Submitted on {new Date(mentorFeedback.updated_at || mentorFeedback.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitMentorFeedback} className="bg-platinum-50 p-4 rounded-xl border border-platinum-200 space-y-3">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-charcoal">Rating:</span>
                        <div className="flex items-center space-x-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              type="button"
                              key={star}
                              onClick={() => setFeedbackRating(star)}
                              className="p-0.5 hover:scale-110 transition focus:outline-none"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= feedbackRating
                                    ? 'text-amber-500 fill-amber-400'
                                    : 'text-platinum-300 hover:text-amber-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <span className="text-xs font-semibold text-mocha-700 ml-2">
                          {feedbackRating} of 5 Stars
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-charcoal mb-1">
                          Comments / Mentorship Experience (Optional)
                        </label>
                        <textarea
                          rows={2}
                          value={feedbackComment}
                          onChange={(e) => setFeedbackComment(e.target.value)}
                          placeholder="Share feedback on responsiveness, topic relevance, or areas of guidance..."
                          className="w-full text-xs p-2.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                        />
                      </div>

                      <div className="flex items-center space-x-2 justify-end">
                        {mentorFeedback && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingFeedback(false);
                              setFeedbackRating(mentorFeedback.rating);
                              setFeedbackComment(mentorFeedback.comment || '');
                            }}
                            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-platinum-300 text-secondary-grey hover:bg-platinum-100 transition"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={submittingFeedback}
                          className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-4 py-1.5 rounded-lg shadow-2xs transition"
                        >
                          {submittingFeedback ? 'Saving...' : mentorFeedback ? 'Update Feedback' : 'Submit Feedback'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Mentorship Match Requests Status Section (Feature 3: Hidden when mentor is assigned) */}
            {!hasActiveMentor && (
              <div className="college-card p-6 border border-platinum-300 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-3">
                  <div>
                    <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                      <span>Mentorship Match Requests</span>
                      <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-2 py-0.5 rounded-full">
                        {dashboardData?.matchRequests?.length || 0}
                      </span>
                    </h3>
                    <p className="text-xs text-secondary-grey mt-0.5">
                      Real-time status of mentorship requests you have sent to alumni mentors.
                    </p>
                  </div>

                  <a
                    href="/find-mentor"
                    className="shrink-0 text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-3 py-1.5 rounded-lg transition shadow-xs flex items-center space-x-1"
                  >
                    <span>Explore Alumni Directory</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                {!dashboardData?.matchRequests || dashboardData.matchRequests.length === 0 ? (
                  <div className="p-6 text-center bg-platinum-100 rounded-xl border border-platinum-200">
                    <p className="text-xs text-secondary-grey font-medium">You haven't requested any mentors yet.</p>
                    <p className="text-[11px] text-mutedGrey mt-0.5">Explore our verified alumni directory and click "Request Match" on a mentor aligned with your goals.</p>
                    <a
                      href="/find-mentor"
                      className="inline-flex items-center space-x-1 text-xs text-mocha-600 font-bold hover:underline mt-2"
                    >
                      <span>Browse Mentors Now</span>
                      <ArrowRight className="w-3 h-3" />
                    </a>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-3 font-bold">Target Mentor</th>
                          <th className="p-3 font-bold">Role & Company</th>
                          <th className="p-3 font-bold">Department</th>
                          <th className="p-3 font-bold">Date Requested</th>
                          <th className="p-3 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {dashboardData.matchRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-platinum-50">
                            <td className="p-3 font-semibold text-charcoal">
                              {req.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                              <span className="block text-[10px] text-mutedGrey">{req.mentor_email}</span>
                            </td>
                            <td className="p-3 text-secondary-grey">{req.mentor_job_role} • {req.mentor_company}</td>
                            <td className="p-3 text-secondary-grey">{req.mentor_department} ('{String(req.mentor_grad_year).slice(-2)})</td>
                            <td className="p-3 text-secondary-grey">{new Date(req.created_at).toLocaleDateString()}</td>
                            <td className="p-3">
                              {req.status === 'Pending' && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 flex items-center space-x-1 w-fit border border-amber-200">
                                  <Clock className="w-3 h-3" />
                                  <span>Pending Review</span>
                                </span>
                              )}
                              {req.status === 'Accepted' && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center space-x-1 w-fit border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Accepted & Assigned</span>
                                </span>
                              )}
                              {req.status === 'Rejected' && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-800 flex items-center space-x-1 w-fit border border-red-200">
                                  <X className="w-3 h-3" />
                                  <span>Declined</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Next Upcoming Session Banner (if scheduled) */}
            {dashboardData?.nextSession && (
              <div className="college-card p-6 border-l-4 border-l-lavender-500 border border-platinum-300 bg-lavender-50/40">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-mocha-600 tracking-wider">
                      Next Scheduled Session
                    </span>
                    <h3 className="font-bold text-base text-charcoal">
                      {dashboardData.nextSession.session_topic}
                    </h3>
                    <p className="text-xs text-secondary-grey flex items-center space-x-3">
                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5 text-mocha-500" />
                        <span>{dashboardData.nextSession.session_date}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5 text-mocha-500" />
                        <span>{dashboardData.nextSession.start_time} - {dashboardData.nextSession.end_time}</span>
                      </span>
                      <span className="font-semibold text-mocha-700">
                        Mode: {dashboardData.nextSession.meeting_mode}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    {dashboardData.nextSession.meeting_link && (
                      <a
                        href={dashboardData.nextSession.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold px-3 py-1.5 rounded-lg transition inline-flex items-center space-x-1"
                      >
                        <span>Join Meeting</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      onClick={() => handleCancelSession(dashboardData.nextSession.id)}
                      className="text-xs text-red-600 hover:underline font-medium px-2 py-1"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2 Columns: Goals Progress & Notifications */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Personal Goals Summary */}
              <div className="college-card p-6 border border-platinum-300">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-2">
                    <Target className="w-4 h-4 text-mocha-500" />
                    <h3 className="font-bold text-sm text-charcoal">Active Mentoring Goals</h3>
                  </div>
                  <button
                    onClick={() => setGoalModalOpen(true)}
                    className="text-xs text-mocha-600 font-semibold hover:underline flex items-center space-x-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Goal</span>
                  </button>
                </div>

                {dashboardData?.goals?.length === 0 ? (
                  <p className="text-xs text-mutedGrey italic">No goals defined yet. Click "Add Goal" to set milestones with your mentor.</p>
                ) : (
                  <div className="space-y-3">
                    {dashboardData.goals.slice(0, 3).map((g) => (
                      <div key={g.id} className="p-3 bg-platinum-100 rounded-lg border border-platinum-200 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-charcoal">{g.title}</span>
                          <span className="text-[10px] font-bold text-mocha-700">{g.progress_percentage}%</span>
                        </div>
                        <div className="w-full bg-platinum-300 rounded-full h-1.5">
                          <div
                            className="bg-mocha-500 h-1.5 rounded-full transition-all duration-300"
                            style={{ width: `${g.progress_percentage}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Announcements & Notifications */}
              <div className="college-card p-6 border border-platinum-300 space-y-4">
                <div className="flex items-center space-x-2">
                  <Bell className="w-4 h-4 text-mocha-500" />
                  <h3 className="font-bold text-sm text-charcoal">Announcements & Updates</h3>
                </div>

                <div className="space-y-2.5">
                  {dashboardData?.announcements?.map((a) => (
                    <div key={a.id} className="p-3 bg-lavender-50 rounded-lg border border-lavender-200">
                      <span className="text-[10px] uppercase font-bold text-mocha-700 block mb-0.5">Campus Notice</span>
                      <h4 className="font-bold text-xs text-charcoal">{a.title}</h4>
                      <p className="text-xs text-secondary-grey mt-0.5">{a.content}</p>
                    </div>
                  ))}

                  {dashboardData?.notifications?.slice(0, 2).map((n) => (
                    <div key={n.id} className="p-2.5 bg-platinum-100 rounded-lg border border-platinum-200 text-xs text-secondary-grey">
                      <span className="font-semibold text-charcoal block">{n.title}</span>
                      <p className="mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* TAB: MATCH REQUESTS */}
        {activeTab === 'requests' && (
          <div className="space-y-6">
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-charcoal">
                    Mentorship Match Requests
                  </h2>
                  <p className="text-xs text-secondary-grey">
                    View the progress of your mentorship applications sent to verified alumni.
                  </p>
                </div>
                <a
                  href="/find-mentor"
                  className="text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-3.5 py-2 rounded-lg transition shadow-xs flex items-center space-x-1.5 self-start sm:self-auto"
                >
                  <span>Find a Mentor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>

              {!dashboardData?.matchRequests || dashboardData.matchRequests.length === 0 ? (
                <div className="p-8 text-center bg-platinum-50 rounded-xl border border-dashed border-platinum-300 space-y-2">
                  <p className="text-sm font-semibold text-charcoal">No mentorship requests sent yet.</p>
                  <p className="text-xs text-secondary-grey">
                    Browse our directory of verified alumni in software, hardware, clean energy, and research to request guidance.
                  </p>
                  <a
                    href="/find-mentor"
                    className="inline-flex items-center space-x-1 text-xs font-bold text-mocha-600 hover:text-mocha-800 underline mt-2"
                  >
                    <span>Open Find a Mentor Directory</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboardData.matchRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-5 rounded-xl border border-platinum-300 bg-white shadow-xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-platinum-100 pb-3">
                        <div>
                          <h3 className="font-bold text-base text-charcoal">
                            {req.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                          </h3>
                          <p className="text-xs text-mocha-600 font-semibold">
                            {req.mentor_job_role} • {req.mentor_company}
                          </p>
                          <p className="text-[11px] text-mutedGrey mt-0.5">
                            {req.mentor_department} (Batch '{String(req.mentor_grad_year).slice(-2)}) • {req.mentor_email}
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center space-x-2">
                          <span className="text-xs text-mutedGrey">
                            Requested: {new Date(req.created_at).toLocaleDateString()}
                          </span>
                          {req.status === 'Pending' && (
                            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800 flex items-center space-x-1 border border-amber-200">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Pending Review</span>
                            </span>
                          )}
                          {req.status === 'Accepted' && (
                            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center space-x-1 border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Accepted / Active Match</span>
                            </span>
                          )}
                          {req.status === 'Rejected' && (
                            <span className="text-xs font-bold px-3 py-1 rounded-full bg-red-100 text-red-800 flex items-center space-x-1 border border-red-200">
                              <X className="w-3.5 h-3.5" />
                              <span>Declined</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {req.message && (
                        <div className="bg-platinum-50 p-3 rounded-lg border border-platinum-200 text-xs">
                          <span className="font-semibold text-charcoal block mb-0.5">Your Message:</span>
                          <p className="text-secondary-grey italic">"{req.message}"</p>
                        </div>
                      )}

                      {req.status === 'Accepted' && (
                        <div className="flex items-center justify-between text-xs text-emerald-800 bg-emerald-50 p-3 rounded-lg border border-emerald-200">
                          <span>You and {req.mentor_name} are officially paired! You can schedule sessions in the sessions tab.</span>
                          <button
                            onClick={() => setActiveTab('sessions')}
                            className="font-bold underline text-emerald-900 hover:text-emerald-950 shrink-0 ml-2"
                          >
                            Schedule Session →
                          </button>
                        </div>
                      )}

                      {req.status === 'Rejected' && (
                        <div className="flex items-center justify-between text-xs text-secondary-grey bg-platinum-100 p-3 rounded-lg">
                          <span>This mentor was unable to take new mentees at this time. You can request another mentor anytime.</span>
                          <a
                            href="/find-mentor"
                            className="font-bold text-mocha-600 hover:underline shrink-0 ml-2"
                          >
                            Explore Other Mentors →
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SESSIONS */}
        {activeTab === 'sessions' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-charcoal">Your Mentoring Sessions</h2>
                <p className="text-xs text-secondary-grey">Track requested, upcoming, and past sessions with your mentor.</p>
              </div>
              {!isPending && (
                <button
                  onClick={() => setSessionModalOpen(true)}
                  className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-xs flex items-center space-x-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Request New Session</span>
                </button>
              )}
            </div>

            {dashboardData?.recentSessions?.length === 0 ? (
              <div className="college-card p-12 text-center border border-platinum-300">
                <Calendar className="w-10 h-10 text-mutedGrey mx-auto mb-2" />
                <h3 className="font-bold text-base text-charcoal">No sessions booked yet</h3>
                <p className="text-xs text-secondary-grey mt-1">
                  {isPending 
                    ? 'Session booking will become active once your primary alumni mentor is assigned.' 
                    : 'Click "Request New Session" to propose a topic and meeting time to your mentor.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {dashboardData?.recentSessions?.map((s) => (
                  <div
                    key={s.id}
                    className="college-card p-5 border border-platinum-300 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center space-x-2">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          s.status === 'Accepted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'Completed'
                              ? 'bg-lavender-200 text-mocha-900'
                              : s.status === 'Requested'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-platinum-300 text-mutedGrey'
                        }`}>
                          {s.status}
                        </span>
                        <span className="text-xs text-mutedGrey">
                          {s.session_date} • {s.start_time} - {s.end_time}
                        </span>
                        <span className="text-xs font-medium text-mocha-700">
                          ({s.meeting_mode})
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-charcoal">{s.session_topic}</h4>
                      {s.agenda && <p className="text-xs text-secondary-grey italic">{s.agenda}</p>}
                      {s.mentor_notes && (
                        <div className="text-xs bg-platinum-100 p-2 rounded border border-platinum-200 mt-2">
                          <span className="font-semibold text-mocha-700 block">Mentor Notes & Action Items:</span>
                          <p className="whitespace-pre-line text-charcoal mt-0.5">{s.mentor_notes}</p>
                          {s.action_items && <p className="text-mutedGrey mt-1">{s.action_items}</p>}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      {s.status === 'Completed' && !s.feedback_rating && (
                        <button
                          onClick={() => {
                            setSelectedSessionForFeedback(s);
                            setFeedbackModalOpen(true);
                          }}
                          className="text-xs bg-lavender-300 hover:bg-lavender-400 text-mocha-900 font-bold px-3 py-1.5 rounded-lg transition"
                        >
                          Submit Feedback ⭐
                        </button>
                      )}

                      {s.feedback_rating && (
                        <span className="text-xs bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded border border-emerald-200 flex items-center space-x-1">
                          <Star className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
                          <span>Rated {s.feedback_rating}/5</span>
                        </span>
                      )}

                      {s.status === 'Accepted' && s.meeting_link && (
                        <a
                          href={s.meeting_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold px-3 py-1.5 rounded-lg transition inline-flex items-center space-x-1"
                        >
                          <span>Join</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      {['Requested', 'Accepted'].includes(s.status) && (
                        <button
                          onClick={() => handleCancelSession(s.id)}
                          className="text-xs text-red-600 hover:underline px-2 py-1"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: GOALS */}
        {activeTab === 'goals' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-charcoal">Mentoring Goals & Milestones</h2>
                <p className="text-xs text-secondary-grey">Manage your technical, career, and placement goals.</p>
              </div>
              <button
                onClick={() => setGoalModalOpen(true)}
                className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-xs flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Goal</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboardData?.goals?.map((g) => (
                <div key={g.id} className="college-card p-5 border border-platinum-300 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-mocha-700 bg-lavender-100 px-2 py-0.5 rounded">
                        {g.category}
                      </span>
                      <h4 className="font-bold text-sm text-charcoal mt-1">{g.title}</h4>
                      {g.target_date && (
                        <span className="text-[11px] text-mutedGrey block mt-0.5">
                          Target Completion: {g.target_date}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteGoal(g.id)}
                      className="text-platinum-400 hover:text-red-600 p-1 transition"
                      title="Delete goal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-mutedGrey font-medium">Progress</span>
                      <span className="font-bold text-mocha-700">{g.progress_percentage}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={g.progress_percentage}
                      onChange={(e) => handleUpdateGoalProgress(g.id, parseInt(e.target.value, 10))}
                      className="w-full accent-mocha-500 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-platinum-200 text-xs">
                    <span className={`font-semibold ${g.status === 'Completed' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {g.status}
                    </span>
                    {g.progress_percentage < 100 && (
                      <button
                        onClick={() => handleUpdateGoalProgress(g.id, 100)}
                        className="text-[11px] text-mocha-600 hover:underline font-semibold"
                      >
                        Mark 100% Done ✓
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE & PREFERENCES */}
        {activeTab === 'profile' && (
          <div className="college-card p-6 sm:p-8 border border-platinum-300 max-w-2xl">
            <h2 className="text-lg font-bold text-charcoal mb-4">Edit Profile & Contact Details</h2>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">College Email Address (Account ID)</label>
                  <input
                    type="email"
                    disabled
                    value={user.email}
                    className="w-full text-xs p-2.5 bg-platinum-200 text-secondary-grey rounded-lg border border-platinum-300 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Personal Email Address *</label>
                  <input
                    type="email"
                    required
                    value={profileForm.personal_email}
                    onChange={(e) => setProfileForm({ ...profileForm, personal_email: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Contact Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Career Interests</label>
                <input
                  type="text"
                  value={profileForm.career_interests}
                  onChange={(e) => setProfileForm({ ...profileForm, career_interests: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Skills to Develop</label>
                <input
                  type="text"
                  value={profileForm.skills_to_develop}
                  onChange={(e) => setProfileForm({ ...profileForm, skills_to_develop: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Mentoring Objectives / Questions</label>
                <textarea
                  rows={3}
                  value={profileForm.mentoring_goals}
                  onChange={(e) => setProfileForm({ ...profileForm, mentoring_goals: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Language</label>
                  <select
                    value={profileForm.preferred_language}
                    onChange={(e) => setProfileForm({ ...profileForm, preferred_language: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Regional">Regional / Dual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Mode</label>
                  <select
                    value={profileForm.preferred_meeting_mode}
                    onChange={(e) => setProfileForm({ ...profileForm, preferred_meeting_mode: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="Hybrid">Hybrid</option>
                    <option value="Online">Online</option>
                    <option value="In-Person">In-Person</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-xs transition"
              >
                Save Preferences
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: LEARNING RESOURCES (STUDENT EXCLUSIVE) */}
        {activeTab === 'resources' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl p-6 border border-platinum-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-wider font-bold text-mocha-600 block">
                  Exclusive Student Repository
                </span>
                <h3 className="text-lg font-bold text-charcoal mt-0.5">
                  Academic & Professional Mentoring Resources
                </h3>
                <p className="text-xs text-secondary-grey mt-0.5">
                  Curated technical roadmaps, interview guides, and skill development materials available to every enrolled student.
                </p>
              </div>

              {/* Search & Filter */}
              <div className="flex flex-col sm:flex-row items-center gap-2 shrink-0">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={resourceSearch}
                    onChange={(e) => setResourceSearch(e.target.value)}
                    placeholder="Search materials..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <select
                  value={resourceCategory}
                  onChange={(e) => setResourceCategory(e.target.value)}
                  className="w-full sm:w-auto text-xs p-2 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-medium"
                >
                  <option value="all">All Categories</option>
                  <option value="Technical Skills">Technical Skills</option>
                  <option value="Career Guidance">Career Guidance</option>
                  <option value="Academic & Research">Academic & Research</option>
                  <option value="Interview Preparation">Interview Preparation</option>
                </select>
              </div>
            </div>

            {/* Resources Grid */}
            {resourcesLoading ? (
              <div className="py-12 text-center text-xs text-mutedGrey">
                <div className="w-8 h-8 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p>Loading curated student resources...</p>
              </div>
            ) : studentResources.length === 0 ? (
              <div className="college-card p-12 text-center text-secondary-grey">
                <BookOpen className="w-10 h-10 text-mutedGrey mx-auto mb-2 opacity-50" />
                <p className="text-sm font-semibold text-charcoal">No resources match your search.</p>
                <p className="text-xs text-mutedGrey mt-1">Try clearing your filters or search keywords.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {studentResources.map((res) => (
                  <div key={res.id} className="college-card p-5 border border-platinum-300 hover:border-mocha-400 hover:shadow-md transition flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-lavender-200 text-mocha-900">
                          {res.category}
                        </span>
                        {res.is_college_official === 1 && (
                          <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Verified Official
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-sm text-charcoal leading-snug">{res.title}</h4>
                      <p className="text-xs text-secondary-grey leading-relaxed line-clamp-3">
                        {res.description}
                      </p>
                    </div>

                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="pt-2 border-t border-platinum-200 text-xs font-bold text-mocha-600 hover:text-mocha-800 flex items-center justify-between transition group"
                    >
                      <span>Open Learning Material</span>
                      <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {/* MODAL: Resubmit Student Profile for Faculty Review */}
      {resubmitModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Resubmit Student Profile for Faculty Review</h3>
                <p className="text-[11px] text-lavender-200">Update your enrollment credentials and submit for departmental verification</p>
              </div>
              <button onClick={() => setResubmitModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleResubmitVerification} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Student Roll Number / College ID *</label>
                <input
                  type="text"
                  required
                  value={resubmitForm.student_id}
                  onChange={(e) => setResubmitForm({ ...resubmitForm, student_id: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Academic Department *</label>
                  <select
                    value={resubmitForm.department}
                    onChange={(e) => setResubmitForm({ ...resubmitForm, department: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    {departments.length > 0 ? (
                      departments.map((dept) => (
                        <option key={dept.id || dept.name} value={dept.name}>
                          {dept.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="Computer Science & Engineering">Computer Science & Engineering</option>
                        <option value="Data Science & AI">Data Science & AI</option>
                        <option value="Electronics & Communication">Electronics & Communication</option>
                        <option value="Information Technology">Information Technology</option>
                        <option value="Mechanical Engineering">Mechanical Engineering</option>
                        <option value="Civil Engineering">Civil Engineering</option>
                        <option value="Biotechnology & Bioengineering">Biotechnology & Bioengineering</option>
                        <option value="Electrical & Electronics">Electrical & Electronics</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Current Academic Year *</label>
                  <select
                    value={resubmitForm.academic_year}
                    onChange={(e) => setResubmitForm({ ...resubmitForm, academic_year: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Class Section *</label>
                  <select
                    value={resubmitForm.section}
                    onChange={(e) => setResubmitForm({ ...resubmitForm, section: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                    <option value="D">Section D</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={resubmitForm.phone}
                    onChange={(e) => setResubmitForm({ ...resubmitForm, phone: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Career Interests & Guidance Focus</label>
                <input
                  type="text"
                  value={resubmitForm.career_interests}
                  onChange={(e) => setResubmitForm({ ...resubmitForm, career_interests: e.target.value })}
                  placeholder="e.g. Cloud Infrastructure, System Design, AI"
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setResubmitModalOpen(false)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resubmitting}
                  className="px-5 py-2 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
                >
                  {resubmitting ? 'Submitting...' : 'Confirm & Resubmit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Request Mentor Change (Feature 4) */}
      {changeModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <RefreshCw className="w-4 h-4 text-lavender-200" />
                <h3 className="font-bold text-sm">Request Mentor Reassignment</h3>
              </div>
              <button onClick={() => setChangeModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleSubmitChangeRequest} className="p-6 space-y-4">
              <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200 text-xs">
                <span className="text-mutedGrey block font-medium">Currently Assigned Mentor:</span>
                <span className="font-bold text-charcoal text-sm">
                  {mentor?.mentor_name?.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                </span>
                <span className="text-secondary-grey block mt-0.5">
                  {mentor?.mentor_job_role} • {mentor?.mentor_company} ({mentor?.mentor_department})
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Primary Reason for Reassignment *
                </label>
                <select
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 font-medium"
                >
                  <option value="Communication difficulties">Communication difficulties</option>
                  <option value="Schedule or availability issues">Schedule or availability issues</option>
                  <option value="Different mentoring goals">Different mentoring goals</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Additional Context or Details (Optional)
                </label>
                <textarea
                  rows={3}
                  value={changeDetails}
                  onChange={(e) => setChangeDetails(e.target.value)}
                  placeholder="Explain any scheduling clashes or goals you would like to address with a new mentor..."
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="p-3 bg-lavender-50 rounded-lg border border-lavender-200 text-[11px] text-mocha-900 leading-relaxed">
                Your request will be confidentially reviewed by your departmental faculty coordinator. Your current match remains valid until reassignment approval.
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setChangeModalOpen(false)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changeSubmitting}
                  className="px-5 py-2 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition flex items-center space-x-1.5"
                >
                  {changeSubmitting ? (
                    <span>Submitting Request...</span>
                  ) : (
                    <>
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Submit Change Request</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {sessionModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Request Mentoring Session</h3>
              <button onClick={() => setSessionModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleRequestSession} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Session Topic *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distributed Caching & Resume Review"
                  value={sessionForm.session_topic}
                  onChange={(e) => setSessionForm({ ...sessionForm, session_topic: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <CalendarDatePicker
                    label="Session Date *"
                    required
                    placeholder="Select session date"
                    minDate={new Date().toISOString().split('T')[0]}
                    value={sessionForm.session_date}
                    onChange={(date) => setSessionForm({ ...sessionForm, session_date: date })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Mode *</label>
                  <select
                    value={sessionForm.meeting_mode}
                    onChange={(e) => setSessionForm({ ...sessionForm, meeting_mode: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="Online">Online Video</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="In-Person">In-Person</option>
                  </select>
                </div>
              </div>

              <div>
                <TimeRangePicker12Hour
                  fromLabel="From Time *"
                  toLabel="To Time *"
                  startTime={sessionForm.start_time}
                  endTime={sessionForm.end_time}
                  onStartTimeChange={(st) => setSessionForm((prev) => ({ ...prev, start_time: st }))}
                  onEndTimeChange={(et) => setSessionForm((prev) => ({ ...prev, end_time: et }))}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Agenda / Questions</label>
                <textarea
                  rows={3}
                  placeholder="Outline key discussion items..."
                  value={sessionForm.agenda}
                  onChange={(e) => setSessionForm({ ...sessionForm, agenda: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setSessionModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey hover:bg-platinum-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Submit Session Feedback */}
      {feedbackModalOpen && selectedSessionForFeedback && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Session Feedback</h3>
              <button onClick={() => setFeedbackModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleSubmitFeedback} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Rating (1 to 5 Stars) *</label>
                <div className="flex items-center space-x-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setFeedbackForm({ ...feedbackForm, rating: star })}
                      className="p-1 text-amber-500 focus:outline-none"
                    >
                      <Star className={`w-6 h-6 ${star <= feedbackForm.rating ? 'fill-amber-400' : 'text-platinum-400'}`} />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-mocha-700 ml-2">{feedbackForm.rating} / 5</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Qualitative Feedback *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="How did this session help your academic/career goals?"
                  value={feedbackForm.feedback_text}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, feedback_text: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Key Learnings / Action Items</label>
                <input
                  type="text"
                  placeholder="e.g. Focus on microservice boundaries, read Chapter 4"
                  value={feedbackForm.key_takeaways}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, key_takeaways: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setFeedbackModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg"
                >
                  Submit Feedback
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Create Goal */}
      {goalModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Create Mentoring Milestone</h3>
              <button onClick={() => setGoalModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleCreateGoal} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Goal Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Build System Design Portfolio project"
                  value={goalForm.title}
                  onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Category *</label>
                  <select
                    value={goalForm.category}
                    onChange={(e) => setGoalForm({ ...goalForm, category: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="Technical Skills">Technical Skills</option>
                    <option value="Resume & Interviews">Resume & Interviews</option>
                    <option value="Career Planning">Career Planning</option>
                    <option value="Higher Studies">Higher Studies</option>
                    <option value="Research Paper">Research Paper</option>
                  </select>
                </div>
                <div>
                  <CalendarDatePicker
                    label="Target Date"
                    placeholder="Select target deadline"
                    minDate={new Date().toISOString().split('T')[0]}
                    value={goalForm.target_date}
                    onChange={(date) => setGoalForm({ ...goalForm, target_date: date })}
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg"
                >
                  Save Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
