import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import {
  GraduationCap, Users, Briefcase, UserCheck, CheckCircle2, XCircle,
  AlertCircle, RefreshCw, Search, ArrowRight, Shield, Download, FileText,
  FileSpreadsheet, FileCode, Eye, KeyRound, Clock, Send, AlertTriangle, X,
  LayoutDashboard, Menu, LogOut
} from 'lucide-react';
import AvatarUpload from '../../components/AvatarUpload';

export default function FacultyPortal() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'students' | 'mentors' | 'assignments' | 'errors' | 'reports' | 'profile'
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Department data states
  const [dashboardData, setDashboardData] = useState(null);
  const [students, setStudents] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [changeRequests, setChangeRequests] = useState([]);
  const [changeRequestsLoading, setChangeRequestsLoading] = useState(false);
  const [changeReviewModalOpen, setChangeReviewModalOpen] = useState(false);
  const [selectedChangeRequest, setSelectedChangeRequest] = useState(null);
  const [changeReviewAction, setChangeReviewAction] = useState('Approved');
  const [changeReviewNotes, setChangeReviewNotes] = useState('');
  const [changeReviewSubmitting, setChangeReviewSubmitting] = useState(false);
  const [errorReports, setErrorReports] = useState([]);
  const [reportData, setReportData] = useState(null);

  // Search and filter states
  const [studentSearch, setStudentSearch] = useState('');
  const [studentYearFilter, setStudentYearFilter] = useState('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState('all');
  const [studentVerificationFilter, setStudentVerificationFilter] = useState('all');

  const [mentorSearch, setMentorSearch] = useState('');
  const [mentorApprovalFilter, setMentorApprovalFilter] = useState('all');

  // Modals
  const [studentModalData, setStudentModalData] = useState(null);
  const [mentorModalData, setMentorModalData] = useState(null);
  const [reportPreviewOpen, setReportPreviewOpen] = useState(false);

  // Verification actions and audit history modals
  const [verificationHistoryModalOpen, setVerificationHistoryModalOpen] = useState(false);
  const [verificationHistory, setVerificationHistory] = useState([]);
  const [historyStudent, setHistoryStudent] = useState(null);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [selectedStudentForReject, setSelectedStudentForReject] = useState(null);

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewNotesInput, setReviewNotesInput] = useState('');
  const [selectedStudentForReview, setSelectedStudentForReview] = useState(null);

  // Error Report Submission Form
  const [errorForm, setErrorForm] = useState({
    recordType: 'student',
    recordId: '',
    issueCategory: 'Incorrect Department',
    description: ''
  });
  const [submittingError, setSubmittingError] = useState(false);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [exportLoading, setExportLoading] = useState(false);

  // Unread notification counts for sidebar badges
  const [notificationCounts, setNotificationCounts] = useState({
    overview: 0,
    students: 0,
    mentors: 0,
    assignments: 0,
    change_requests: 0,
    errors: 0,
    reports: 0,
    profile: 0
  });

  const fetchNotificationCounts = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/faculty/notification-counts'), {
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
      const res = await fetch(apiUrl('/api/faculty/notifications/mark-seen'), {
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

  const permissions = user?.profile?.permissions || [];
  const hasPerm = (permKey) => permissions.includes(permKey) || user?.role === 'admin';

  useEffect(() => {
    fetchFacultyData();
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

  const fetchFacultyData = async () => {
    if (!token) return;
    setLoading(true);
    setStatusMessage('');
    setErrorMessage('');

    try {
      const [dashRes, stuRes, menRes, assignRes, errRes, changeRes] = await Promise.all([
        fetch(apiUrl('/api/faculty/dashboard'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/faculty/students'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/faculty/mentors'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/faculty/assignments'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/faculty/error-reports'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/faculty/mentor-change-requests'), { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (dashRes.ok) {
        const dJson = await dashRes.json();
        setDashboardData(dJson);
        if (dJson.notificationCounts) {
          setNotificationCounts(dJson.notificationCounts);
        }
      }
      if (stuRes.ok) setStudents((await stuRes.json()).students || []);
      if (menRes.ok) setMentors((await menRes.json()).mentors || []);
      if (assignRes.ok) setAssignments((await assignRes.json()).assignments || []);
      if (errRes.ok) setErrorReports((await errRes.json()).reports || []);
      if (changeRes && changeRes.ok) setChangeRequests((await changeRes.json()).changeRequests || []);

      // If user has report view permission, load department report
      if (hasPerm('view_department_reports')) {
        const repRes = await fetch(apiUrl('/api/faculty/reports'), { headers: { Authorization: `Bearer ${token}` } });
        if (repRes.ok) {
          const rData = await repRes.json();
          setReportData(rData.report);
        }
      }
    } catch (err) {
      console.error('Failed to load faculty portal data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReviewChangeRequest = async (e) => {
    e.preventDefault();
    if (!selectedChangeRequest) return;
    setChangeReviewSubmitting(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/faculty/mentor-change-requests/${selectedChangeRequest.id}/respond`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: changeReviewAction,
          response_notes: changeReviewNotes
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage(data.message || `Mentor change request ${changeReviewAction.toLowerCase()} successfully!`);
      setChangeReviewModalOpen(false);
      setSelectedChangeRequest(null);
      setChangeReviewNotes('');
      fetchFacultyData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to review mentor change request.');
    } finally {
      setChangeReviewSubmitting(false);
    }
  };

  const handleVerifyStudent = async (studentId, decision, rejectionReason = '', notes = '') => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/faculty/verify-student'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          studentId,
          decision,
          rejection_reason: rejectionReason,
          notes: notes || `Reviewed by ${user?.name || 'department coordinator'}.`
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setStudentModalData(null);
      setRejectModalOpen(false);
      setReviewModalOpen(false);
      setRejectionReasonInput('');
      setReviewNotesInput('');
      fetchFacultyData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleOpenVerificationHistory = async (student) => {
    try {
      const res = await fetch(apiUrl(`/api/faculty/students/${student.id}/verification-history`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setVerificationHistory(data.history || []);
        setHistoryStudent(student);
        setVerificationHistoryModalOpen(true);
      }
    } catch (err) {
      setErrorMessage('Failed to load verification history.');
    }
  };

  const handleVerifyAlumni = async (mentorId, decision) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/faculty/verify-alumni'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ mentorId, decision, notes: 'Department coordinator verification.' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setMentorModalData(null);
      fetchFacultyData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleSubmitErrorReport = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    setSubmittingError(true);

    try {
      const res = await fetch(apiUrl('/api/faculty/error-reports'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(errorForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setErrorForm({
        recordType: 'student',
        recordId: '',
        issueCategory: 'Incorrect Department',
        description: ''
      });
      fetchFacultyData();
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSubmittingError(false);
    }
  };

  const handleExport = async (format) => {
    if (!token) {
      setErrorMessage('Please log in again to export reports.');
      return;
    }

    if (!hasPerm('export_department_reports')) {
      setErrorMessage('Your faculty account lacks the export_department_reports permission. Please contact the administrator.');
      return;
    }

    setExportLoading(true);
    setStatusMessage('');
    setErrorMessage('');

    try {
      const response = await fetch(apiUrl(`/api/faculty/reports/export?format=${encodeURIComponent(format)}`), {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        let msg = `Download failed (${response.status}).`;
        try {
          const errData = await response.json();
          msg = errData.error || msg;
        } catch {
          // Keep default message if not json
        }
        throw new Error(msg);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error('The server returned an empty report.');
      }

      const disposition = response.headers.get('Content-Disposition');
      const ext = format === 'excel' || format === 'xlsx' ? 'xlsx' : format;
      const safeDept = (departmentName || 'Department').replace(/[^a-zA-Z0-9]/g, '_');
      let filename = `GPREC_${safeDept}_Mentoring_Report_${new Date().toISOString().slice(0, 10)}.${ext}`;
      if (disposition && disposition.includes('filename=')) {
        const match = disposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }

      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);

      setStatusMessage(`Successfully downloaded ${filename}`);
    } catch (err) {
      setErrorMessage(err.message || 'Unable to download department report.');
    } finally {
      setExportLoading(false);
    }
  };

  // Filter students
  const filteredStudents = students.filter(s => {
    const matchesSearch = !studentSearch ||
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      (s.roll_number && s.roll_number.toLowerCase().includes(studentSearch.toLowerCase())) ||
      (s.college_email && s.college_email.toLowerCase().includes(studentSearch.toLowerCase()));

    const matchesYear = studentYearFilter === 'all' || s.academic_year === studentYearFilter;
    const matchesStatus = studentStatusFilter === 'all' ||
      (studentStatusFilter === 'assigned' && s.mentorship_status === 'active') ||
      (studentStatusFilter === 'unassigned' && s.mentorship_status !== 'active');

    const matchesVerification = studentVerificationFilter === 'all' ||
      (s.verification_status || 'Pending') === studentVerificationFilter;

    return matchesSearch && matchesYear && matchesStatus && matchesVerification;
  });

  // Filter mentors
  const filteredMentors = mentors.filter(m => {
    const matchesSearch = !mentorSearch ||
      m.name.toLowerCase().includes(mentorSearch.toLowerCase()) ||
      (m.company && m.company.toLowerCase().includes(mentorSearch.toLowerCase())) ||
      (m.college_email && m.college_email.toLowerCase().includes(mentorSearch.toLowerCase()));

    const matchesApproval = mentorApprovalFilter === 'all' || m.approval_status === mentorApprovalFilter;

    return matchesSearch && matchesApproval;
  });

  const departmentName = user?.department || dashboardData?.faculty?.department || 'Department Coordinator';

  if (loading && !dashboardData) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="flex items-center space-x-2 text-mocha-700">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span className="text-sm font-semibold">Loading Department Records...</span>
        </div>
      </div>
    );
  }

  // Dynamic navigation items matching Admin Portal design standard
  const navItems = [
    {
      id: 'overview',
      label: 'Department Overview',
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
      id: 'students',
      label: 'Students Directory',
      icon: GraduationCap,
      badge: notificationCounts.students > 0 ? notificationCounts.students : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'students',
      onClick: () => {
        setActiveTab('students');
        markSectionSeen('students');
      }
    },
    {
      id: 'mentors',
      label: 'Alumni Mentors',
      icon: Briefcase,
      badge: notificationCounts.mentors > 0 ? notificationCounts.mentors : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'mentors',
      onClick: () => {
        setActiveTab('mentors');
        markSectionSeen('mentors');
      }
    },
    {
      id: 'assignments',
      label: 'Mentoring Matches',
      icon: UserCheck,
      badge: notificationCounts.assignments > 0 ? notificationCounts.assignments : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'assignments',
      onClick: () => {
        setActiveTab('assignments');
        markSectionSeen('assignments');
      }
    },
    {
      id: 'change_requests',
      label: 'Mentor Changes',
      icon: RefreshCw,
      badge: notificationCounts.change_requests > 0 ? notificationCounts.change_requests : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'change_requests',
      onClick: () => {
        setActiveTab('change_requests');
        markSectionSeen('change_requests');
      }
    },
    {
      id: 'errors',
      label: 'Report Record Errors',
      icon: AlertTriangle,
      badge: notificationCounts.errors > 0 ? notificationCounts.errors : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'errors',
      onClick: () => {
        setActiveTab('errors');
        markSectionSeen('errors');
      }
    },
    {
      id: 'reports',
      label: 'Reports & Analytics',
      icon: FileSpreadsheet,
      badge: notificationCounts.reports > 0 ? notificationCounts.reports : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'reports',
      onClick: () => {
        setActiveTab('reports');
        markSectionSeen('reports');
      }
    },
    {
      id: 'profile',
      label: 'Profile & Permissions',
      icon: Shield,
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
              <span className="font-bold text-sm text-white">Faculty Navigation</span>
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
          {/* Faculty Header Badge inside Sidebar */}
          <div className="p-3 bg-mocha-700/70 rounded-xl border border-white/10 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-mocha-800 border border-white/20 flex items-center justify-center text-lavender-300 shrink-0 shadow-xs">
              <Shield className="w-5 h-5 text-lavender-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-white truncate block">Faculty Portal</span>
                <span className="text-[9px] bg-lavender-300 text-mocha-900 font-extrabold px-1.5 py-0.2 rounded uppercase">
                  Coordinator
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
              <Shield className="w-4 h-4 text-lavender-300" />
            </div>
            <div>
              <span className="text-xs font-bold text-charcoal block leading-tight">Faculty Portal</span>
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

        {/* Notifications / Alerts */}
        {statusMessage && (
          <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-200 flex items-center justify-between shadow-2xs">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
            <button onClick={() => setStatusMessage('')} className="text-emerald-700 font-bold">✕</button>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-center justify-between shadow-2xs">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage('')} className="text-red-700 font-bold">✕</button>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 1: OVERVIEW */}
        {/* ==================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Overview Header Banner */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-platinum-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5">
                <div className="w-12 h-12 rounded-xl bg-mocha-600 flex items-center justify-center text-lavender-300 font-extrabold text-xl shadow-xs shrink-0">
                  <GraduationCap className="w-6 h-6 text-lavender-300" />
                </div>
                <div>
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-charcoal leading-tight">
                      {departmentName}
                    </h1>
                    <span className="text-[10px] bg-lavender-300 text-mocha-900 font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                      {user?.profile?.designation || 'Faculty Coordinator'}
                    </span>
                  </div>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    G. Pulla Reddy Engineering College (Autonomous) • Alumni Mentoring Management
                  </p>
                  <div className="text-[11px] text-mutedGrey mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>Coordinator: <strong className="text-charcoal font-medium">{user?.name}</strong></span>
                    <span>Email: <strong className="text-charcoal font-medium">{user?.email}</strong></span>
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
                  onClick={fetchFacultyData}
                  className="p-2 bg-platinum-100 hover:bg-platinum-200 text-charcoal rounded-xl border border-platinum-300 transition"
                  title="Refresh records"
                >
                  <RefreshCw className={`w-4 h-4 text-mocha-700 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* 4 Summary Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Department Students */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Department Students</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {dashboardData?.metrics?.totalStudents || students.length || 0}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{dashboardData?.metrics?.activeAssignments || 0} currently paired</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-mocha-50 text-mocha-700 flex items-center justify-center shrink-0 border border-mocha-100">
                  <GraduationCap className="w-6 h-6 text-mocha-600" />
                </div>
              </div>

              {/* Card 2: Alumni Mentors */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Alumni Mentors</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {dashboardData?.metrics?.totalMentors || mentors.length || 0}
                  </span>
                  <span className="text-[11px] text-mocha-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{mentors.filter(m => m.approval_status === 'approved').length} verified alumni</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-lavender-100 text-mocha-900 flex items-center justify-center shrink-0 border border-lavender-200">
                  <Briefcase className="w-6 h-6 text-mocha-700" />
                </div>
              </div>

              {/* Card 3: Active Matches */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Mentoring Matches</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-emerald-800 mt-1 block">
                    {dashboardData?.metrics?.activeAssignments || assignments.length || 0}
                  </span>
                  <span className="text-[11px] text-amber-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{dashboardData?.metrics?.unassignedStudents || 0} awaiting match</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                  <UserCheck className="w-6 h-6 text-emerald-600" />
                </div>
              </div>

              {/* Card 4: Action Items */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Action Requests</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-amber-900 mt-1 block">
                    {changeRequests.filter(r => r.status === 'Pending').length + (dashboardData?.metrics?.pendingErrors || 0)}
                  </span>
                  <span className="text-[11px] text-amber-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{changeRequests.filter(r => r.status === 'Pending').length} changes, {dashboardData?.metrics?.pendingErrors || 0} issues</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-100">
                  <AlertTriangle className="w-6 h-6 text-amber-600" />
                </div>
              </div>
            </div>

          {/* Quick Action Navigation Panels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              onClick={() => setActiveTab('students')}
              className="college-card p-5 cursor-pointer hover:border-mocha-400 hover:shadow-md transition space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 bg-lavender-200 text-mocha-900 rounded-lg">
                  <Users className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-mutedGrey" />
              </div>
              <h3 className="font-bold text-sm text-charcoal">Verify Student Records</h3>
              <p className="text-xs text-secondary-grey">
                Review enrolled department students, track academic standing, and monitor mentorship connections.
              </p>
            </div>

            <div
              onClick={() => setActiveTab('mentors')}
              className="college-card p-5 cursor-pointer hover:border-mocha-400 hover:shadow-md transition space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 bg-lavender-200 text-mocha-900 rounded-lg">
                  <Briefcase className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-mutedGrey" />
              </div>
              <h3 className="font-bold text-sm text-charcoal">Alumni Mentor Profiles</h3>
              <p className="text-xs text-secondary-grey">
                Track alumni volunteers affiliated with {departmentName}, check mentee capacity, and verify credentials.
              </p>
            </div>

            <div
              onClick={() => setActiveTab('reports')}
              className="college-card p-5 cursor-pointer hover:border-mocha-400 hover:shadow-md transition space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 bg-lavender-200 text-mocha-900 rounded-lg">
                  <FileText className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-mutedGrey" />
              </div>
              <h3 className="font-bold text-sm text-charcoal">Department Analytics & Reports</h3>
              <p className="text-xs text-secondary-grey">
                Generate live visual analytics, preview department reports, and export official PDF/Excel rosters.
              </p>
            </div>
          </div>

          {/* Recent Department Activity Table */}
          <div className="college-card p-6 space-y-4">
            <h3 className="font-bold text-sm text-charcoal flex items-center space-x-2">
              <Clock className="w-4 h-4 text-mocha-500" />
              <span>Recent Department Oversight & Verification Activity</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                    <th className="p-3 font-bold">Timestamp</th>
                    <th className="p-3 font-bold">Action Type</th>
                    <th className="p-3 font-bold">Target</th>
                    <th className="p-3 font-bold">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-platinum-200">
                  {(!dashboardData?.recentActivity || dashboardData.recentActivity.length === 0) ? (
                    <tr>
                      <td colSpan="4" className="p-4 text-center text-secondary-grey">
                        No recent activity recorded for this department.
                      </td>
                    </tr>
                  ) : (
                    dashboardData.recentActivity.map(act => (
                      <tr key={act.id} className="hover:bg-platinum-50">
                        <td className="p-3 text-secondary-grey whitespace-nowrap">
                          {new Date(act.created_at).toLocaleDateString()} {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="p-3 font-bold text-mocha-700">{act.action_type}</td>
                        <td className="p-3 capitalize text-charcoal font-medium">{act.target_type}</td>
                        <td className="p-3 text-secondary-grey">{act.description}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 2: DEPARTMENT STUDENTS */}
      {/* ==================================================== */}
      {activeTab === 'students' && (
        <div className="space-y-4 college-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
            <div>
              <h3 className="font-bold text-base text-charcoal">
                Enrolled Department Students — {departmentName}
              </h3>
              <p className="text-xs text-secondary-grey">
                Official students registered in your academic department. Department data isolation strictly enforced.
              </p>
            </div>
            <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1 rounded-full">
              {filteredStudents.length} of {students.length} Students
            </span>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
            <div className="relative">
              <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-2.5" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search name, roll no, email..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
              />
            </div>

            <div>
              <select
                value={studentYearFilter}
                onChange={(e) => setStudentYearFilter(e.target.value)}
                className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              >
                <option value="all">All Academic Years</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
            </div>

            <div>
              <select
                value={studentVerificationFilter}
                onChange={(e) => setStudentVerificationFilter(e.target.value)}
                className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-medium"
              >
                <option value="all">All Verification Statuses</option>
                <option value="Verified">Verified Enrolled</option>
                <option value="Pending">Pending Review</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div>
              <select
                value={studentStatusFilter}
                onChange={(e) => setStudentStatusFilter(e.target.value)}
                className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              >
                <option value="all">All Mentorship Statuses</option>
                <option value="assigned">Assigned / Matched</option>
                <option value="unassigned">Unassigned (Awaiting Match)</option>
              </select>
            </div>
          </div>

          {/* Students Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                  <th className="p-3 font-bold">Student Name & Roll No</th>
                  <th className="p-3 font-bold">Year & Section</th>
                  <th className="p-3 font-bold">Verification Status</th>
                  <th className="p-3 font-bold">College Email</th>
                  <th className="p-3 font-bold">Mentorship Status</th>
                  <th className="p-3 font-bold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-platinum-200">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-secondary-grey">
                      No department student records match the active search and filters.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map(s => (
                    <tr key={s.id} className="hover:bg-platinum-50">
                      <td className="p-3 font-semibold text-charcoal">
                        <div>{s.name}</div>
                        <span className="text-[10px] text-mutedGrey font-mono">Roll: {s.roll_number}</span>
                      </td>
                      <td className="p-3 text-secondary-grey font-medium">
                        <div>{s.academic_year}</div>
                        <span className="text-[10px] text-mutedGrey">Section {s.section || 'A'}</span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center space-x-1 ${
                          (s.verification_status || 'Pending') === 'Verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : (s.verification_status || 'Pending') === 'Rejected'
                            ? 'bg-red-100 text-red-800'
                            : (s.verification_status || 'Pending') === 'Needs Review'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          <span>{s.verification_status || 'Pending'}</span>
                        </span>
                      </td>
                      <td className="p-3 text-secondary-grey">
                        <div>{s.college_email}</div>
                        <div className="text-[10px] text-mutedGrey">{s.phone || '-'}</div>
                      </td>
                      <td className="p-3">
                        {s.mentorship_status === 'active' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Matched ({s.mentor_name || 'Assigned'})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            Awaiting Match
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setStudentModalData(s)}
                            className="px-2.5 py-1 bg-mocha-500 hover:bg-mocha-600 text-white rounded text-[11px] font-semibold transition"
                          >
                            Review & Verify
                          </button>
                          <button
                            onClick={() => handleOpenVerificationHistory(s)}
                            className="px-2 py-1 bg-platinum-200 hover:bg-platinum-300 text-charcoal rounded text-[11px] font-medium transition"
                            title="View Verification History"
                          >
                            Audit Trail
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 3: DEPARTMENT ALUMNI MENTORS */}
      {/* ==================================================== */}
      {activeTab === 'mentors' && (
        <div className="space-y-4 college-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
            <div>
              <h3 className="font-bold text-base text-charcoal">
                Department Alumni Mentors — {departmentName}
              </h3>
              <p className="text-xs text-secondary-grey">
                Verified alumni volunteers affiliated with your department.
              </p>
            </div>
            <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1 rounded-full">
              {filteredMentors.length} of {mentors.length} Mentors
            </span>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
            <div className="relative">
              <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-2.5" />
              <input
                type="text"
                value={mentorSearch}
                onChange={(e) => setMentorSearch(e.target.value)}
                placeholder="Search alumni name, company, email..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
              />
            </div>

            <div>
              <select
                value={mentorApprovalFilter}
                onChange={(e) => setMentorApprovalFilter(e.target.value)}
                className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              >
                <option value="all">All Approval Statuses</option>
                <option value="approved">Approved & Active</option>
                <option value="pending">Pending Approval</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* Mentors Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                  <th className="p-3 font-bold">Mentor Name & Alumni ID</th>
                  <th className="p-3 font-bold">Graduation Year</th>
                  <th className="p-3 font-bold">Company & Job Role</th>
                  <th className="p-3 font-bold">Contact Email & Phone</th>
                  <th className="p-3 font-bold">Active Mentees / Capacity</th>
                  <th className="p-3 font-bold">Approval Status</th>
                  <th className="p-3 font-bold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-platinum-200">
                {filteredMentors.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-6 text-center text-secondary-grey">
                      No alumni mentors found matching active filters.
                    </td>
                  </tr>
                ) : (
                  filteredMentors.map(m => (
                    <tr key={m.id} className="hover:bg-platinum-50">
                      <td className="p-3 font-semibold text-charcoal">
                        <div>{m.name}</div>
                        <span className="text-[10px] text-mutedGrey font-mono">{m.alumni_id || 'ID Pending'}</span>
                      </td>
                      <td className="p-3 text-secondary-grey">{m.graduation_year}</td>
                      <td className="p-3 text-charcoal font-medium">
                        <div>{m.job_role}</div>
                        <div className="text-[10px] text-secondary-grey">{m.company}</div>
                      </td>
                      <td className="p-3 text-secondary-grey">
                        <div>{m.college_email}</div>
                        <div className="text-[10px] text-mutedGrey">{m.phone || '-'}</div>
                      </td>
                      <td className="p-3 font-bold">
                        <span className={`${m.active_mentees >= m.max_mentees ? 'text-red-700' : 'text-emerald-700'}`}>
                          {m.active_mentees || 0} / {m.max_mentees || 3}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.approval_status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                          m.approval_status === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {m.approval_status.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => setMentorModalData(m)}
                          className="px-2.5 py-1 bg-mocha-500 hover:bg-mocha-600 text-white rounded text-[11px] font-semibold transition"
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 4: MENTORING & ROUNDS */}
      {/* ==================================================== */}
      {activeTab === 'assignments' && (
        <div className="space-y-4 college-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
            <div>
              <h3 className="font-bold text-base text-charcoal">
                Active Department Mentoring Matches — {departmentName}
              </h3>
              <p className="text-xs text-secondary-grey">
                Live paired student-mentor connections within your department.
              </p>
            </div>
            <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1 rounded-full">
              {assignments.length} Active Matches
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                  <th className="p-3 font-bold">Student Name & Roll</th>
                  <th className="p-3 font-bold">Academic Year</th>
                  <th className="p-3 font-bold">Assigned Mentor</th>
                  <th className="p-3 font-bold">Company / Role</th>
                  <th className="p-3 font-bold">Assigned Date</th>
                  <th className="p-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-platinum-200">
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-secondary-grey">
                      No active mentor assignments found for this department.
                    </td>
                  </tr>
                ) : (
                  assignments.map(a => (
                    <tr key={a.id} className="hover:bg-platinum-50">
                      <td className="p-3 font-semibold text-charcoal">
                        <div>{a.student_name}</div>
                        <span className="text-[10px] text-mutedGrey font-mono">Roll: {a.student_roll}</span>
                      </td>
                      <td className="p-3 text-secondary-grey">{a.academic_year}</td>
                      <td className="p-3 font-semibold text-charcoal">{a.mentor_name}</td>
                      <td className="p-3 text-secondary-grey">
                        <div>{a.mentor_role}</div>
                        <div className="text-[10px] text-mutedGrey">{a.mentor_company}</div>
                      </td>
                      <td className="p-3 text-secondary-grey whitespace-nowrap">
                        {new Date(a.assigned_at).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {a.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB: MENTOR CHANGE REQUESTS (Feature 4) */}
      {/* ==================================================== */}
      {activeTab === 'change_requests' && (
        <div className="space-y-4 college-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
            <div>
              <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                <RefreshCw className="w-5 h-5 text-mocha-600" />
                <span>Department Mentor Change Requests — {departmentName}</span>
              </h3>
              <p className="text-xs text-secondary-grey">
                Review and approve or reject reassignment requests submitted by students in your assigned department.
              </p>
            </div>
            <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1 rounded-full">
              {changeRequests.filter(r => r.status === 'Pending').length} Pending Requests
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                  <th className="p-3 font-bold">Student Name & Roll</th>
                  <th className="p-3 font-bold">Current Mentor</th>
                  <th className="p-3 font-bold">Reason</th>
                  <th className="p-3 font-bold">Additional Context</th>
                  <th className="p-3 font-bold">Date Submitted</th>
                  <th className="p-3 font-bold text-center">Status</th>
                  <th className="p-3 font-bold text-right">Review Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-platinum-200">
                {changeRequests.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-6 text-center text-secondary-grey">
                      No mentor change requests submitted for {departmentName}.
                    </td>
                  </tr>
                ) : (
                  changeRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-platinum-50">
                      <td className="p-3 font-semibold text-charcoal">
                        <div>{req.student_name}</div>
                        <span className="text-[10px] text-mutedGrey font-mono">Roll: {req.student_roll}</span>
                      </td>
                      <td className="p-3 text-secondary-grey">
                        <div className="font-semibold text-charcoal">{req.mentor_name}</div>
                        <span className="text-[10px] text-mutedGrey">{req.mentor_job_role} • {req.mentor_company}</span>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded font-medium bg-lavender-100 text-mocha-900 border border-lavender-200">
                          {req.reason}
                        </span>
                      </td>
                      <td className="p-3 text-secondary-grey max-w-xs truncate" title={req.additional_details || 'None'}>
                        {req.additional_details || '—'}
                      </td>
                      <td className="p-3 text-mutedGrey whitespace-nowrap">
                        {new Date(req.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          req.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : req.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-red-100 text-red-800 border border-red-300'
                        }`}>
                          {req.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {req.status === 'Pending' ? (
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => {
                                setSelectedChangeRequest(req);
                                changeReviewAction !== 'Approved' && setChangeReviewAction('Approved');
                                setChangeReviewNotes('');
                                setChangeReviewModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setSelectedChangeRequest(req);
                                setChangeReviewAction('Rejected');
                                setChangeReviewNotes('');
                                setChangeReviewModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-[11px] font-semibold transition"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-mutedGrey">
                            Resolved ({req.response_notes ? `"${req.response_notes}"` : 'Done'})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 5: REPORT RECORD ERRORS */}
      {/* ==================================================== */}
      {activeTab === 'errors' && (
        <div className="space-y-6">
          {/* Submission Form */}
          <div className="college-card p-6 space-y-4">
            <div className="border-b border-platinum-200 pb-3">
              <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>Report Student or Alumni Record Discrepancy</span>
              </h3>
              <p className="text-xs text-secondary-grey mt-0.5">
                Faculty oversight tool: Report incorrect departments, duplicate registrations, inaccurate roll numbers, or credential issues for administrative correction.
              </p>
            </div>

            <form onSubmit={handleSubmitErrorReport} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-charcoal mb-1">Record Type *</label>
                  <select
                    value={errorForm.recordType}
                    onChange={(e) => setErrorForm({ ...errorForm, recordType: e.target.value })}
                    className="w-full p-2 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="student">Student Record</option>
                    <option value="mentor">Alumni Mentor Record</option>
                    <option value="assignment">Mentorship Match</option>
                    <option value="other">Other Institutional Data</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-charcoal mb-1">Issue Category *</label>
                  <select
                    value={errorForm.issueCategory}
                    onChange={(e) => setErrorForm({ ...errorForm, issueCategory: e.target.value })}
                    className="w-full p-2 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="Incorrect Department">Incorrect Department Assignment</option>
                    <option value="Duplicate Account">Duplicate Account Registered</option>
                    <option value="Wrong Roll Number">Wrong Roll Number / Identifier</option>
                    <option value="Invalid Contact Details">Inactive or Bounced Email/Phone</option>
                    <option value="Capacity Conflict">Mentor Capacity Conflict</option>
                    <option value="Other Discrepancy">Other Discrepancy</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-charcoal mb-1">Record Identifier / User ID (Optional)</label>
                  <input
                    type="text"
                    value={errorForm.recordId}
                    onChange={(e) => setErrorForm({ ...errorForm, recordId: e.target.value })}
                    placeholder="e.g. Roll No or Student Name"
                    className="w-full p-2 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">Issue Description & Evidence *</label>
                <textarea
                  required
                  rows={3}
                  value={errorForm.description}
                  onChange={(e) => setErrorForm({ ...errorForm, description: e.target.value })}
                  placeholder="Provide precise details of the inaccuracy so administrative staff can verify against college records..."
                  className="w-full p-2.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingError || !hasPerm('report_record_errors')}
                  className="px-4 py-2 bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-lg transition disabled:opacity-50 flex items-center space-x-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Data Error Report</span>
                </button>
              </div>
            </form>
          </div>

          {/* Existing Error Reports Table */}
          <div className="college-card p-6 space-y-4">
            <h3 className="font-bold text-sm text-charcoal">
              Department Error Reports History ({errorReports.length})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                    <th className="p-3 font-bold">Reported Date</th>
                    <th className="p-3 font-bold">Type</th>
                    <th className="p-3 font-bold">Category</th>
                    <th className="p-3 font-bold">Description</th>
                    <th className="p-3 font-bold">Reported By</th>
                    <th className="p-3 font-bold">Resolution Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-platinum-200">
                  {errorReports.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-6 text-center text-secondary-grey">
                        No record errors reported for this department. All records verified.
                      </td>
                    </tr>
                  ) : (
                    errorReports.map(err => (
                      <tr key={err.id} className="hover:bg-platinum-50">
                        <td className="p-3 text-secondary-grey whitespace-nowrap">
                          {new Date(err.created_at).toLocaleDateString()}
                        </td>
                        <td className="p-3 capitalize font-semibold">{err.record_type}</td>
                        <td className="p-3 font-bold text-charcoal">{err.issue_category}</td>
                        <td className="p-3 text-secondary-grey max-w-xs">{err.description}</td>
                        <td className="p-3 text-secondary-grey">{err.reporter_name || 'Faculty Member'}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            err.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' :
                            err.status === 'investigating' ? 'bg-blue-100 text-blue-800' :
                            err.status === 'dismissed' ? 'bg-platinum-200 text-charcoal' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {err.status.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 6: DEPARTMENT REPORTS & ANALYTICS */}
      {/* ==================================================== */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          {!hasPerm('view_department_reports') ? (
            <div className="college-card p-8 text-center space-y-3">
              <Shield className="w-10 h-10 text-mutedGrey mx-auto" />
              <h3 className="font-bold text-base text-charcoal">Report Access Restricted</h3>
              <p className="text-xs text-secondary-grey max-w-md mx-auto">
                Your faculty account currently does not have the <code>view_department_reports</code> permission granted.
                Please contact the program administrator to request access.
              </p>
            </div>
          ) : (
            <>
              {/* Reports Action Bar */}
              <div className="college-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-base text-charcoal">
                    Department Analytics & Export — {departmentName}
                  </h3>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Live department statistics computed directly from verified collegiate records.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setReportPreviewOpen(true)}
                    className="px-3.5 py-1.5 bg-white border border-platinum-300 hover:bg-platinum-100 text-charcoal text-xs font-bold rounded-lg shadow-sm flex items-center space-x-1.5 transition"
                  >
                    <Eye className="w-3.5 h-3.5 text-mocha-500" />
                    <span>Preview Report</span>
                  </button>

                  <button
                    onClick={() => handleExport('pdf')}
                    disabled={!hasPerm('export_department_reports') || exportLoading}
                    className="px-3.5 py-1.5 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1.5"
                    title={hasPerm('export_department_reports') ? 'Download PDF Report' : 'Export permission required'}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exportLoading ? 'Downloading...' : 'Download PDF'}</span>
                  </button>

                  <button
                    onClick={() => handleExport('excel')}
                    disabled={!hasPerm('export_department_reports') || exportLoading}
                    className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1.5"
                    title={hasPerm('export_department_reports') ? 'Download Excel Workbook' : 'Export permission required'}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{exportLoading ? 'Downloading...' : 'Download Excel'}</span>
                  </button>

                  <button
                    onClick={() => handleExport('csv')}
                    disabled={!hasPerm('export_department_reports') || exportLoading}
                    className="px-3.5 py-1.5 bg-charcoal hover:bg-black disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1.5"
                    title={hasPerm('export_department_reports') ? 'Download CSV' : 'Export permission required'}
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    <span>{exportLoading ? 'Downloading...' : 'Download CSV'}</span>
                  </button>
                </div>
              </div>

              {/* Department Charts Visual Analytics */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Chart 1: Mentorship Allocation Donut */}
                <div className="college-card p-5 space-y-4">
                  <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">
                    Mentorship Allocation Status
                  </h4>
                  {reportData?.summary ? (
                    <div className="space-y-4">
                      <div className="flex justify-center items-center h-44">
                        <svg className="w-36 h-36 transform -rotate-90" viewBox="0 0 36 36">
                          {/* Background Circle */}
                          <path
                            className="text-platinum-200"
                            strokeWidth="4"
                            stroke="currentColor"
                            fill="none"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                          {/* Assigned Circle */}
                          <path
                            className="text-mocha-500"
                            strokeDasharray={`${
                              reportData.summary.totalStudents > 0
                                ? Math.round((reportData.summary.studentsWithMentor / reportData.summary.totalStudents) * 100)
                                : 0
                            }, 100`}
                            strokeWidth="4"
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="none"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                        </svg>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-mocha-500 inline-block" />
                            <span className="text-secondary-grey">Assigned Students:</span>
                          </span>
                          <span className="font-bold text-charcoal">{reportData.summary.studentsWithMentor}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-platinum-300 inline-block" />
                            <span className="text-secondary-grey">Awaiting Assignment:</span>
                          </span>
                          <span className="font-bold text-charcoal">{reportData.summary.studentsWaiting}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 flex items-center justify-center text-xs text-secondary-grey">No data</div>
                  )}
                </div>

                {/* Chart 2: Mentor Capacity Utilization Bar */}
                <div className="college-card p-5 space-y-4">
                  <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">
                    Alumni Mentor Capacity
                  </h4>
                  {reportData?.summary ? (
                    <div className="space-y-5 pt-2">
                      <div>
                        <div className="flex justify-between text-xs mb-1 font-semibold">
                          <span>Capacity Utilization</span>
                          <span>
                            {reportData.summary.totalCapacity > 0
                              ? Math.round((reportData.summary.currentAllocation / reportData.summary.totalCapacity) * 100)
                              : 0}%
                          </span>
                        </div>
                        <div className="w-full bg-platinum-200 h-3 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-600 h-full rounded-full transition-all"
                            style={{
                              width: `${
                                reportData.summary.totalCapacity > 0
                                  ? Math.min(100, Math.round((reportData.summary.currentAllocation / reportData.summary.totalCapacity) * 100))
                                  : 0
                              }%`
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="p-3 bg-platinum-100 rounded-lg">
                          <span className="text-[10px] text-secondary-grey font-bold uppercase block">Current Allocation</span>
                          <span className="text-lg font-bold text-charcoal">{reportData.summary.currentAllocation} Mentees</span>
                        </div>
                        <div className="p-3 bg-platinum-100 rounded-lg">
                          <span className="text-[10px] text-secondary-grey font-bold uppercase block">Available Slots</span>
                          <span className="text-lg font-bold text-emerald-700">{reportData.summary.remainingCapacity} Slots</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 flex items-center justify-center text-xs text-secondary-grey">No data</div>
                  )}
                </div>

                {/* Chart 3: Verification & Data Integrity */}
                <div className="college-card p-5 space-y-4">
                  <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">
                    Verification & Quality Status
                  </h4>
                  {reportData?.summary ? (
                    <div className="space-y-3 pt-2 text-xs">
                      <div className="p-3 bg-platinum-100 rounded-lg flex justify-between items-center">
                        <span className="text-secondary-grey">Total Faculty in Department:</span>
                        <span className="font-bold text-charcoal">{reportData.summary.totalFaculty}</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-lg flex justify-between items-center">
                        <span className="text-secondary-grey">Pending Alumni Verifications:</span>
                        <span className="font-bold text-amber-700">{reportData.summary.pendingApprovals}</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-lg flex justify-between items-center">
                        <span className="text-secondary-grey">Unresolved Data Error Reports:</span>
                        <span className="font-bold text-red-700">{reportData.summary.unresolvedErrors}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 flex items-center justify-center text-xs text-secondary-grey">No data</div>
                  )}
                </div>

              </div>

              {/* Mentorship Matches Summary Table */}
              <div className="college-card p-6 space-y-4">
                <h4 className="font-bold text-sm text-charcoal">
                  Department Mentoring Summary Overview
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                        <th className="p-3 font-bold">Metric Indicator</th>
                        <th className="p-3 font-bold">Department Total</th>
                        <th className="p-3 font-bold">Status Assessment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-platinum-200">
                      <tr>
                        <td className="p-3 font-semibold text-charcoal">Registered Department Students</td>
                        <td className="p-3 font-bold">{reportData?.summary?.totalStudents || 0}</td>
                        <td className="p-3 text-secondary-grey">Enrolled undergraduates in {departmentName}</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold text-charcoal">Assigned Mentorships</td>
                        <td className="p-3 font-bold text-emerald-700">{reportData?.summary?.studentsWithMentor || 0}</td>
                        <td className="p-3 text-secondary-grey">Currently active 1-on-1 alumni mentorship matches</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold text-charcoal">Students Awaiting Mentor</td>
                        <td className="p-3 font-bold text-amber-700">{reportData?.summary?.studentsWaiting || 0}</td>
                        <td className="p-3 text-secondary-grey">Available for assignment rounds</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold text-charcoal">Total Mentor Capacity</td>
                        <td className="p-3 font-bold">{reportData?.summary?.totalCapacity || 0} slots</td>
                        <td className="p-3 text-secondary-grey">Cumulative capacity from approved alumni</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold text-charcoal">Available Remaining Capacity</td>
                        <td className="p-3 font-bold text-emerald-700">{reportData?.summary?.remainingCapacity || 0} slots</td>
                        <td className="p-3 text-secondary-grey">Capacity ready to accept new students</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 7: PROFILE & PERMISSIONS */}
      {/* ==================================================== */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="college-card p-6 space-y-6">
            <h3 className="font-bold text-base text-charcoal border-b border-platinum-200 pb-3">
              Faculty Profile & Contact Channels
            </h3>

            {/* Profile Photo Upload */}
            <div className="p-4 bg-platinum-100 rounded-xl border border-platinum-200">
              <AvatarUpload
                currentAvatar={user?.avatar}
                name={user?.name}
                size="lg"
                onUploaded={() => fetchFacultyData()}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Full Name</span>
                <span className="font-semibold text-charcoal text-sm">{user?.name}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Employee ID</span>
                <span className="font-semibold text-charcoal text-sm font-mono">{user?.profile?.employee_id || 'FAC-001'}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Assigned Department</span>
                <span className="font-semibold text-charcoal text-sm">{departmentName}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Academic Designation</span>
                <span className="font-semibold text-charcoal text-sm">{user?.profile?.designation || 'Faculty Coordinator'}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Official Email</span>
                <span className="font-semibold text-charcoal text-sm">{user?.email}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Personal Email</span>
                <span className="font-semibold text-charcoal text-sm">{user?.profile?.personal_email || 'Not provided'}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Contact Phone Number</span>
                <span className="font-semibold text-charcoal text-sm">{user?.profile?.phone || 'Not provided'}</span>
              </div>

              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200">
                <span className="text-secondary-grey block font-bold text-[10px] uppercase">Account Status</span>
                <span className="inline-block px-2 py-0.5 mt-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  {user?.status?.toUpperCase() || 'ACTIVE'}
                </span>
              </div>
            </div>
          </div>

          {/* Granular Permissions Breakdown */}
          <div className="college-card p-6 space-y-4">
            <div className="border-b border-platinum-200 pb-3">
              <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                <KeyRound className="w-5 h-5 text-mocha-500" />
                <span>Assigned Granular Administrative Permissions</span>
              </h3>
              <p className="text-xs text-secondary-grey mt-0.5">
                Permissions granted by the college program administrator controlling what actions you can perform on departmental records.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { key: 'view_department_records', label: 'View Department Records', desc: 'Browse enrolled students and alumni affiliated with your department.' },
                { key: 'track_verification_status', label: 'Track Verification Status', desc: 'Monitor verification and approval milestones for departmental candidates.' },
                { key: 'report_record_errors', label: 'Report Record Errors', desc: 'Submit data discrepancies and duplicate alerts for administrative resolution.' },
                { key: 'approve_student_records', label: 'Approve Student Records', desc: 'Formally verify student enrollments and academic standing.' },
                { key: 'approve_alumni_records', label: 'Approve Alumni Records', desc: 'Review and approve alumni mentor applications from your department.' },
                { key: 'launch_mentoring_rounds', label: 'Launch Mentoring Rounds', desc: 'Initiate departmental matching cycles for student batches.' },
                { key: 'match_students_mentors', label: 'Match Students & Mentors', desc: 'Assign mentors directly to departmental students adhering to capacity.' },
                { key: 'manage_department_workflows', label: 'Manage Department Workflows', desc: 'Configure department-specific goals, tracks, and guidelines.' },
                { key: 'view_department_reports', label: 'View Department Reports', desc: 'Access the analytics dashboard and preview official department reports.' },
                { key: 'export_department_reports', label: 'Export Department Reports', desc: 'Download official PDF, Excel, and CSV rosters for your department.' }
              ].map(p => {
                const isGranted = hasPerm(p.key);
                return (
                  <div
                    key={p.key}
                    className={`p-3 rounded-xl border flex items-start space-x-3 transition ${
                      isGranted ? 'bg-platinum-50 border-emerald-300' : 'bg-platinum-100/50 border-platinum-200 opacity-60'
                    }`}
                  >
                    <div className="mt-0.5">
                      {isGranted ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <XCircle className="w-4 h-4 text-mutedGrey" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-charcoal flex items-center space-x-2">
                        <span>{p.label}</span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${
                          isGranted ? 'bg-emerald-100 text-emerald-800' : 'bg-platinum-200 text-secondary-grey'
                        }`}>
                          {isGranted ? 'GRANTED' : 'RESTRICTED'}
                        </span>
                      </div>
                      <p className="text-[11px] text-secondary-grey mt-0.5">{p.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      </main>

      {/* ==================================================== */}
      {/* MODAL: REVIEW MENTOR CHANGE REQUEST (Feature 4) */}
      {/* ==================================================== */}
      {changeReviewModalOpen && selectedChangeRequest && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className={`${
              changeReviewAction === 'Approved' ? 'bg-emerald-700' : 'bg-red-700'
            } text-white px-6 py-4 flex items-center justify-between`}>
              <div className="flex items-center space-x-2">
                <RefreshCw className="w-4 h-4 text-white" />
                <h3 className="font-bold text-sm">
                  {changeReviewAction === 'Approved' ? 'Approve Mentor Reassignment' : 'Decline Mentor Reassignment'}
                </h3>
              </div>
              <button onClick={() => setChangeReviewModalOpen(false)}><X className="w-4 h-4 text-white" /></button>
            </div>
            <form onSubmit={handleReviewChangeRequest} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200 space-y-1">
                <div><strong>Student:</strong> {selectedChangeRequest.student_name} ({selectedChangeRequest.department})</div>
                <div><strong>Current Mentor:</strong> {selectedChangeRequest.mentor_name}</div>
                <div><strong>Reason:</strong> <span className="font-semibold text-mocha-800">{selectedChangeRequest.reason}</span></div>
                {selectedChangeRequest.additional_details && (
                  <div className="text-secondary-grey italic pt-1">"{selectedChangeRequest.additional_details}"</div>
                )}
              </div>

              {changeReviewAction === 'Approved' ? (
                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-900 leading-relaxed text-[11px]">
                  Approving this request will safely complete the student's current mentor assignment, notify the student, and make them eligible to request or be assigned a new alumni mentor.
                </div>
              ) : (
                <div className="p-3 bg-red-50 rounded-lg border border-red-200 text-red-900 leading-relaxed text-[11px]">
                  Declining this request keeps the current assignment active and returns your review notes to the student mentee.
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Reviewer Notes / Guidance for Student (Optional)
                </label>
                <textarea
                  rows={3}
                  value={changeReviewNotes}
                  onChange={(e) => setChangeReviewNotes(e.target.value)}
                  placeholder="Enter comments or suggestions regarding the reassignment..."
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setChangeReviewModalOpen(false)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changeReviewSubmitting}
                  className={`px-5 py-2 text-white rounded-lg text-xs font-semibold transition ${
                    changeReviewAction === 'Approved'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {changeReviewSubmitting ? 'Processing...' : `Confirm ${changeReviewAction}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: VIEW STUDENT DETAILS */}
      {/* ==================================================== */}
      {studentModalData && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Student Academic Record</h3>
              <button onClick={() => setStudentModalData(null)}><X className="w-5 h-5 text-white/80 hover:text-white" /></button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Full Name</span>
                  <span className="font-bold text-charcoal">{studentModalData.name}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Roll Number</span>
                  <span className="font-bold text-charcoal font-mono">{studentModalData.roll_number}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">College Email</span>
                  <span className="text-charcoal">{studentModalData.college_email}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Personal Email</span>
                  <span className="text-charcoal">{studentModalData.personal_email || '-'}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Academic Year & Section</span>
                  <span className="text-charcoal font-semibold">{studentModalData.academic_year} • Section {studentModalData.section || 'A'}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Current Verification Status</span>
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                    (studentModalData.verification_status || 'Pending') === 'Verified'
                      ? 'bg-emerald-100 text-emerald-800'
                      : (studentModalData.verification_status || 'Pending') === 'Rejected'
                      ? 'bg-red-100 text-red-800'
                      : (studentModalData.verification_status || 'Pending') === 'Needs Review'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {studentModalData.verification_status || 'Pending'}
                  </span>
                </div>
              </div>

              {studentModalData.rejection_reason && (
                <div className="p-3 bg-red-50 rounded border border-red-200">
                  <span className="text-[10px] text-red-800 uppercase font-bold block mb-1">Previous Rejection Reason</span>
                  <p className="text-red-900">{studentModalData.rejection_reason}</p>
                </div>
              )}

              {studentModalData.career_interests && (
                <div className="p-3 bg-platinum-50 rounded border border-platinum-200">
                  <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Career Interests</span>
                  <p className="text-charcoal">{studentModalData.career_interests}</p>
                </div>
              )}

              {/* Verification Action Buttons if has permission */}
              <div className="border-t border-platinum-200 pt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleOpenVerificationHistory(studentModalData);
                  }}
                  className="px-3 py-1.5 bg-platinum-200 hover:bg-platinum-300 text-charcoal rounded font-semibold transition"
                >
                  View Audit History
                </button>

                {hasPerm('approve_student_records') && (
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentForReview(studentModalData);
                        setReviewNotesInput('');
                        setReviewModalOpen(true);
                      }}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold transition"
                    >
                      Needs Review
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentForReject(studentModalData);
                        setRejectionReasonInput('');
                        setRejectModalOpen(true);
                      }}
                      className="px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded font-bold transition"
                    >
                      Reject Record
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyStudent(studentModalData.id, 'Verified')}
                      className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-bold transition flex items-center space-x-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verify Student</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Reject Student Verification (Mandatory Rejection Reason) */}
      {rejectModalOpen && selectedStudentForReject && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-red-700 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Reject Student Enrollment Record</h3>
              <button onClick={() => setRejectModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!rejectionReasonInput.trim()) {
                  alert('Rejection reason is mandatory.');
                  return;
                }
                handleVerifyStudent(selectedStudentForReject.id, 'Rejected', rejectionReasonInput.trim());
              }}
              className="p-6 space-y-4 text-xs"
            >
              <div className="bg-red-50 p-3 rounded-lg border border-red-200 text-red-900">
                <span className="font-bold block">Rejecting: {selectedStudentForReject.name} ({selectedStudentForReject.roll_number})</span>
                <span className="text-[11px] block mt-0.5">A clear rejection reason is mandatory so the student knows what needs correction.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Mandatory Rejection Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  placeholder="e.g. Roll number STU-2023-045 is not found on CSE 3rd Year enrolled roster."
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(false)}
                  className="px-3.5 py-1.5 border border-platinum-300 rounded text-charcoal hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white font-bold rounded"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Request Student Profile Review */}
      {reviewModalOpen && selectedStudentForReview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-blue-700 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Request Student Profile Review</h3>
              <button onClick={() => setReviewModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerifyStudent(selectedStudentForReview.id, 'Needs Review', '', reviewNotesInput.trim());
              }}
              className="p-6 space-y-4 text-xs"
            >
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 text-blue-900">
                <span className="font-bold block">Review requested for: {selectedStudentForReview.name}</span>
                <span className="text-[11px] block mt-0.5">The student will be notified to review and update their registered credentials.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Feedback / Requested Corrections</label>
                <textarea
                  rows={3}
                  value={reviewNotesInput}
                  onChange={(e) => setReviewNotesInput(e.target.value)}
                  placeholder="e.g. Please update your current academic year and verify your section."
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-3.5 py-1.5 border border-platinum-300 rounded text-charcoal hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded"
                >
                  Submit Review Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Student Verification Audit History */}
      {verificationHistoryModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white p-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Student Verification Audit Trail</h3>
                <p className="text-[11px] text-lavender-200">
                  {historyStudent?.name} ({historyStudent?.roll_number}) • {historyStudent?.department}
                </p>
              </div>
              <button onClick={() => setVerificationHistoryModalOpen(false)}><X className="w-5 h-5 text-white/80 hover:text-white" /></button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto text-xs">
              {verificationHistory.length === 0 ? (
                <div className="py-8 text-center text-secondary-grey">
                  No verification history entries recorded yet for this student.
                </div>
              ) : (
                <div className="space-y-3">
                  {verificationHistory.map((h) => (
                    <div key={h.id} className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          h.new_status === 'Verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : h.new_status === 'Rejected'
                            ? 'bg-red-100 text-red-800'
                            : h.new_status === 'Needs Review'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {h.new_status}
                        </span>
                        <span className="text-[10px] text-mutedGrey">
                          {new Date(h.created_at).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-secondary-grey text-[11px] mt-1">
                        Reviewed by: <strong className="text-charcoal">{h.reviewer_name || 'System / Auto'}</strong>
                        {h.previous_status && <span className="ml-2">(Previous: {h.previous_status})</span>}
                      </div>
                      {h.rejection_reason && (
                        <div className="text-red-800 bg-red-50 p-2 rounded border border-red-200 mt-1">
                          <strong>Rejection Reason:</strong> {h.rejection_reason}
                        </div>
                      )}
                      {h.notes && (
                        <p className="text-charcoal mt-1 text-[11px]">{h.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setVerificationHistoryModalOpen(false)}
                  className="px-4 py-1.5 bg-mocha-500 hover:bg-mocha-600 text-white rounded font-semibold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: VIEW MENTOR DETAILS */}
      {/* ==================================================== */}
      {mentorModalData && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Alumni Mentor Credentials</h3>
              <button onClick={() => setMentorModalData(null)}><X className="w-5 h-5 text-white/80 hover:text-white" /></button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Full Name</span>
                  <span className="font-bold text-charcoal">{mentorModalData.name}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Alumni ID</span>
                  <span className="font-bold text-charcoal font-mono">{mentorModalData.alumni_id || '-'}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Organization & Role</span>
                  <span className="text-charcoal font-semibold">{mentorModalData.job_role} @ {mentorModalData.company}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Graduation Year</span>
                  <span className="text-charcoal">{mentorModalData.graduation_year} ({mentorModalData.years_of_experience} yrs exp)</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Contact Email</span>
                  <span className="text-charcoal">{mentorModalData.college_email}</span>
                </div>
                <div className="p-2.5 bg-platinum-100 rounded">
                  <span className="text-[10px] text-secondary-grey uppercase block font-bold">Capacity Status</span>
                  <span className="font-bold text-emerald-700">{mentorModalData.active_mentees || 0} / {mentorModalData.max_mentees || 3} Mentees</span>
                </div>
              </div>

              {mentorModalData.areas_of_expertise && (
                <div className="p-3 bg-platinum-50 rounded border border-platinum-200">
                  <span className="text-[10px] text-secondary-grey uppercase font-bold block mb-1">Areas of Expertise</span>
                  <p className="text-charcoal">{mentorModalData.areas_of_expertise}</p>
                </div>
              )}

              {/* Verification Action Buttons if has permission */}
              {hasPerm('approve_alumni_records') && mentorModalData.approval_status === 'pending' && (
                <div className="border-t border-platinum-200 pt-4 flex items-center justify-end space-x-2">
                  <button
                    onClick={() => handleVerifyAlumni(mentorModalData.id, 'reject')}
                    className="px-3.5 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded font-bold transition"
                  >
                    Decline
                  </button>
                  <button
                    onClick={() => handleVerifyAlumni(mentorModalData.id, 'approve')}
                    className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-bold transition flex items-center space-x-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve Mentor Profile</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: REPORT PREVIEW */}
      {/* ==================================================== */}
      {reportPreviewOpen && reportData && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-platinum-300 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="bg-mocha-500 text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <h3 className="font-bold text-sm">Official Report Preview — {departmentName}</h3>
              </div>
              <button onClick={() => setReportPreviewOpen(false)}><X className="w-5 h-5 text-white/80 hover:text-white" /></button>
            </div>

            {/* Document Content */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              {/* College Header */}
              <div className="text-center border-b border-platinum-300 pb-4 space-y-1">
                <h2 className="text-base font-bold text-charcoal">G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS)</h2>
                <h3 className="text-xs font-semibold text-mocha-700">Alumni Mentoring Program — Department Oversight Report</h3>
                <p className="text-[11px] text-secondary-grey">
                  Department: <strong>{departmentName}</strong> • Generated: {new Date(reportData.generatedAt).toLocaleString()}
                </p>
              </div>

              {/* Summary KPIs */}
              <div>
                <h4 className="font-bold text-charcoal text-xs uppercase tracking-wider mb-2">Executive Summary KPIs</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 bg-platinum-100 rounded">
                    <span className="text-[10px] text-secondary-grey block">Total Students</span>
                    <span className="font-bold text-sm text-charcoal">{reportData.summary.totalStudents}</span>
                  </div>
                  <div className="p-2.5 bg-platinum-100 rounded">
                    <span className="text-[10px] text-secondary-grey block">Alumni Mentors</span>
                    <span className="font-bold text-sm text-charcoal">{reportData.summary.totalMentors}</span>
                  </div>
                  <div className="p-2.5 bg-platinum-100 rounded">
                    <span className="text-[10px] text-secondary-grey block">Active Matches</span>
                    <span className="font-bold text-sm text-emerald-700">{reportData.summary.studentsWithMentor}</span>
                  </div>
                  <div className="p-2.5 bg-platinum-100 rounded">
                    <span className="text-[10px] text-secondary-grey block">Available Capacity</span>
                    <span className="font-bold text-sm text-emerald-700">{reportData.summary.remainingCapacity} Slots</span>
                  </div>
                </div>
              </div>

              {/* Students Table */}
              <div>
                <h4 className="font-bold text-charcoal text-xs uppercase tracking-wider mb-2">
                  Registered Students ({reportData.students?.length || 0})
                </h4>
                <div className="border border-platinum-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-platinum-100 text-charcoal border-b border-platinum-200">
                      <tr>
                        <th className="p-2 font-bold">Roll No</th>
                        <th className="p-2 font-bold">Name</th>
                        <th className="p-2 font-bold">Year</th>
                        <th className="p-2 font-bold">College Email</th>
                        <th className="p-2 font-bold">Assigned Mentor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-platinum-100">
                      {(reportData.students || []).map(s => (
                        <tr key={s.id}>
                          <td className="p-2 font-mono">{s.roll_number || '-'}</td>
                          <td className="p-2 font-semibold">{s.name}</td>
                          <td className="p-2">{s.academic_year}</td>
                          <td className="p-2 text-secondary-grey">{s.college_email}</td>
                          <td className="p-2">{s.assigned_mentor_name || 'Unassigned'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer with Export Buttons */}
            <div className="p-4 bg-platinum-100 border-t border-platinum-300 flex items-center justify-between shrink-0">
              <span className="text-xs text-secondary-grey">
                {hasPerm('export_department_reports')
                  ? 'Ready for download in official formats.'
                  : 'Notice: Export permission required to download files.'}
              </span>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleExport('pdf')}
                  disabled={!hasPerm('export_department_reports') || exportLoading}
                  className="px-3 py-1.5 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportLoading ? 'Downloading...' : 'Download PDF'}</span>
                </button>
                <button
                  onClick={() => handleExport('excel')}
                  disabled={!hasPerm('export_department_reports') || exportLoading}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{exportLoading ? 'Downloading...' : 'Download Excel'}</span>
                </button>
                <button
                  onClick={() => handleExport('csv')}
                  disabled={!hasPerm('export_department_reports') || exportLoading}
                  className="px-3 py-1.5 bg-charcoal hover:bg-black disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>{exportLoading ? 'Downloading...' : 'Download CSV'}</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
