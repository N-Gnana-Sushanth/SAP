import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import {
  ShieldCheck, Users, Briefcase, UserCheck, Calendar, Star,
  CheckCircle2, XCircle, AlertCircle, RefreshCw, Plus, Send,
  ExternalLink, Search, ArrowRight, History, Sliders, Bell, Clock,
  GraduationCap, Download, FileText, FileSpreadsheet, FileCode, Eye, KeyRound,
  AlertTriangle, Settings, Check, X, Shield, Building2,
  LayoutDashboard, LogOut, Menu, Mail
} from 'lucide-react';
import AvatarUpload from '../../components/AvatarUpload';
import CalendarDatePicker from '../../components/CalendarDatePicker';
import TimeRangePicker12Hour from '../../components/TimeRangePicker12Hour';
import { parse12HourTime, timeToMinutes } from '../../components/TimePicker12Hour';


export default function AdminPortal() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const [overviewSearch, setOverviewSearch] = useState('');
  const [overviewDept, setOverviewDept] = useState('all');
  const [overviewPage, setOverviewPage] = useState(1);
  const [dashboardData, setDashboardData] = useState(null);
  const [mentors, setMentors] = useState([]);
  const [students, setStudents] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'assignments' | 'approvals' | 'users' | 'sessions' | 'announcements' | 'audit'

  // Manual Student-Mentor Assignment state
  const [manualAssignModalOpen, setManualAssignModalOpen] = useState(false);
  const [selectedStudentForAssign, setSelectedStudentForAssign] = useState(null);
  const [selectedMentorForAssign, setSelectedMentorForAssign] = useState('');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [assigningLoading, setAssigningLoading] = useState(false);

  // Individual Mentor Capacity Management state
  const [capacityModalOpen, setCapacityModalOpen] = useState(false);
  const [selectedMentorForCapacity, setSelectedMentorForCapacity] = useState(null);
  const [newCapacityInput, setNewCapacityInput] = useState(3);
  const [capacitySaving, setCapacitySaving] = useState(false);

  // Two-Step Confirmation Safe Account Removal state
  const [deactivateModalOpen, setDeactivateModalOpen] = useState(false);
  const [selectedUserForDeactivation, setSelectedUserForDeactivation] = useState(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const [deactivatingLoading, setDeactivatingLoading] = useState(false);

  // Announcement state
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    target_audience: 'all'
  });

  // Event state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    date: '',
    time: '04:00 PM - 06:00 PM',
    location: 'Auditorium B & Virtual Stream',
    speaker: '',
    speaker_role: '',
    category: 'Keynote'
  });
  const [eventStartTime, setEventStartTime] = useState('04:00 PM');
  const [eventEndTime, setEventEndTime] = useState('06:00 PM');
  const [sessionFilterFromDate, setSessionFilterFromDate] = useState('');
  const [sessionFilterToDate, setSessionFilterToDate] = useState('');

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Search, Filtering & Pagination States for Students & Mentors Tables
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDeptFilter, setStudentDeptFilter] = useState('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState('all');
  const [studentPage, setStudentPage] = useState(1);

  const [mentorSearch, setMentorSearch] = useState('');
  const [mentorDeptFilter, setMentorDeptFilter] = useState('all');
  const [mentorApprovalFilter, setMentorApprovalFilter] = useState('all');
  const [mentorPage, setMentorPage] = useState(1);

  const [profileModalData, setProfileModalData] = useState(null); // { type: 'student' | 'mentor', person: ... }
  const PAGE_SIZE = 8;

  // Faculty Management State
  const [facultyList, setFacultyList] = useState([]);
  const [facultySearch, setFacultySearch] = useState('');
  const [facultyDeptFilter, setFacultyDeptFilter] = useState('all');
  const [facultyPermissionsModal, setFacultyPermissionsModal] = useState(null); // { faculty, perms }
  const [facultyDeptModal, setFacultyDeptModal] = useState(null); // { faculty, newDept }
  const [facultyPasswordModal, setFacultyPasswordModal] = useState(null); // { faculty, newPassword }

  // Faculty Permission System State (+ New Permission)
  const [systemPermissions, setSystemPermissions] = useState([]);
  const [newPermissionModalOpen, setNewPermissionModalOpen] = useState(false);
  const [newPermissionForm, setNewPermissionForm] = useState({
    name: '',
    description: '',
    associated_action: 'none'
  });
  const [newPermissionError, setNewPermissionError] = useState('');
  const [newPermissionSaving, setNewPermissionSaving] = useState(false);

  // Edit Permission State
  const [editPermissionModalOpen, setEditPermissionModalOpen] = useState(false);
  const [editingPermission, setEditingPermission] = useState(null);
  const [editPermissionForm, setEditPermissionForm] = useState({
    name: '',
    description: '',
    associated_action: 'none',
    is_active: 1
  });
  const [editPermissionError, setEditPermissionError] = useState('');
  const [editPermissionSaving, setEditPermissionSaving] = useState(false);

  // Reports & Analytics State (Exactly two primary report options: Overall & Department-wise)
  const [reportMode, setReportMode] = useState('overall'); // 'overall' | 'department'
  const [selectedReportDept, setSelectedReportDept] = useState('Computer Science & Engineering');
  const [overallReportData, setOverallReportData] = useState(null);
  const [deptReportData, setDeptReportData] = useState(null);
  const [reportPreviewOpen, setReportPreviewOpen] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // Directory Export Tools State (Independent Directory Downloads in Report Center)
  const [activeDirectoryTool, setActiveDirectoryTool] = useState('students'); // 'students' | 'mentors'
  const [studentDirDeptFilter, setStudentDirDeptFilter] = useState('all');
  const [studentDirStatusFilter, setStudentDirStatusFilter] = useState('all');
  const [studentDirSearch, setStudentDirSearch] = useState('');
  const [studentDirList, setStudentDirList] = useState([]);
  const [studentDirTotal, setStudentDirTotal] = useState(0);
  const [studentDirLoading, setStudentDirLoading] = useState(false);
  const [studentDirPreviewModal, setStudentDirPreviewModal] = useState(false);

  const [alumniDirDeptFilter, setAlumniDirDeptFilter] = useState('all');
  const [alumniDirApprovalFilter, setAlumniDirApprovalFilter] = useState('all');
  const [alumniDirSearch, setAlumniDirSearch] = useState('');
  const [alumniDirList, setAlumniDirList] = useState([]);
  const [alumniDirTotal, setAlumniDirTotal] = useState(0);
  const [alumniDirLoading, setAlumniDirLoading] = useState(false);
  const [alumniDirPreviewModal, setAlumniDirPreviewModal] = useState(false);

  // Settings & Capacity State
  const [capacitySetting, setCapacitySetting] = useState(3);
  const [inputCapacity, setInputCapacity] = useState(3);
  const [capacityWarningModal, setCapacityWarningModal] = useState(null); // { affectedMentors }
  const [collegeDomainsSetting, setCollegeDomainsSetting] = useState('gprec.ac.in,college.edu');
  const [settingsSaving, setSettingsSaving] = useState(false);

  // Error Reports State
  const [errorReports, setErrorReports] = useState([]);
  const [resolveErrorModal, setResolveErrorModal] = useState(null); // { report, notes, status }

  // Centralized Department Management state (Feature 2)
  const [departmentsData, setDepartmentsData] = useState([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [addDeptModalOpen, setAddDeptModalOpen] = useState(false);
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [deptSaving, setDeptSaving] = useState(false);
  const [renameDeptModalOpen, setRenameDeptModalOpen] = useState(false);
  const [selectedDeptForRename, setSelectedDeptForRename] = useState(null);
  const [renameDeptName, setRenameDeptName] = useState('');
  const [impactModalOpen, setImpactModalOpen] = useState(false);
  const [selectedDeptForImpact, setSelectedDeptForImpact] = useState(null);
  const [deptImpactData, setDeptImpactData] = useState(null);
  const [deptTogglingStatus, setDeptTogglingStatus] = useState(false);

  // Mentor Change Requests Review state (Feature 4)
  const [changeRequests, setChangeRequests] = useState([]);
  const [changeRequestsLoading, setChangeRequestsLoading] = useState(false);
  const [changeRequestsError, setChangeRequestsError] = useState(null);
  const [changeRequestFilter, setChangeRequestFilter] = useState('All');
  const [reviewChangeModalOpen, setReviewChangeModalOpen] = useState(false);
  const [selectedChangeRequest, setSelectedChangeRequest] = useState(null);
  const [changeReviewAction, setChangeReviewAction] = useState('Approved');
  const [changeReviewNotes, setChangeReviewNotes] = useState('');
  const [changeReviewSubmitting, setChangeReviewSubmitting] = useState(false);

  // Mentorship Feedback Oversight state (Feature 5)
  const [mentorFeedbackList, setMentorFeedbackList] = useState([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState(null);
  const [feedbackFilterRating, setFeedbackFilterRating] = useState('all');

  // Email Notifications History State
  const [emailNotifications, setEmailNotifications] = useState([]);
  const [emailNotifMetrics, setEmailNotifMetrics] = useState({ total: 0, sent: 0, failed: 0, pending: 0 });
  const [emailNotifLoading, setEmailNotifLoading] = useState(false);
  const [emailNotifError, setEmailNotifError] = useState(null);
  const [emailNotifFilterStatus, setEmailNotifFilterStatus] = useState('all');
  const [emailNotifFilterType, setEmailNotifFilterType] = useState('all');
  const [emailNotifSearch, setEmailNotifSearch] = useState('');
  const [selectedNotifForDetails, setSelectedNotifForDetails] = useState(null);
  const [retryingNotifId, setRetryingNotifId] = useState(null);

  // Real-Time Notification Badges State (Unseen Records)
  const [notificationCounts, setNotificationCounts] = useState({
    students: 0,
    mentors: 0,
    assignments: 0,
    matching: 0,
    approvals: 0,
    change_requests: 0,
    feedback: 0
  });

  const fetchNotificationCounts = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/admin/notification-counts'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.counts) setNotificationCounts(data.counts);
      }
    } catch (e) {
      // Background count fetch
    }
  };

  const markSectionSeen = async (category) => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/admin/notifications/mark-seen'), {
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
    } catch (e) {
      // Mark seen background call
    }
  };

  const departmentsList = departmentsData.length > 0 
    ? departmentsData.map(d => d.name)
    : [
        'Computer Science & Engineering',
        'Data Science & AI',
        'Electronics & Communication',
        'Information Technology',
        'Mechanical Engineering',
        'Civil Engineering',
        'Biotechnology & Bioengineering',
        'Electrical & Electronics'
      ];

  useEffect(() => {
    fetchAdminData();
    fetchDepartments();
    fetchMentorChangeRequests();
    fetchMentorFeedbackList();
    fetchEmailNotifications();
    fetchNotificationCounts();
    fetchPermissions();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      fetchNotificationCounts();
    }, 5000);
    return () => clearInterval(interval);
  }, [token]);

  useEffect(() => {
    if (activeTab === 'change_requests') {
      fetchMentorChangeRequests();
      markSectionSeen('change_requests');
    } else if (activeTab === 'mentor_feedback') {
      fetchMentorFeedbackList();
      markSectionSeen('feedback');
    } else if (activeTab === 'departments') {
      fetchDepartments();
    } else if (activeTab === 'email_notifications' || activeTab === 'settings') {
      fetchEmailNotifications();
    } else if (['students', 'mentors', 'assignments', 'matching', 'approvals'].includes(activeTab)) {
      markSectionSeen(activeTab);
    }
  }, [activeTab]);

  const fetchDepartments = async () => {
    if (!token) return;
    setDepartmentsLoading(true);
    try {
      const res = await fetch(apiUrl('/api/admin/departments'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDepartmentsData(data.departments || []);
      }
    } catch (err) {
      console.error('Failed to load departments:', err);
    } finally {
      setDepartmentsLoading(false);
    }
  };

  const fetchMentorChangeRequests = async () => {
    if (!token) return;
    setChangeRequestsLoading(true);
    setChangeRequestsError(null);
    try {
      const res = await fetch(apiUrl('/api/admin/mentor-change-requests'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChangeRequests(data.changeRequests || data.requests || []);
      } else {
        const errData = await res.json().catch(() => ({}));
        const msg = errData.error || `HTTP ${res.status}: Failed to load change requests`;
        setChangeRequestsError(msg);
        console.error('Failed to load mentor change requests:', msg);
      }
    } catch (err) {
      setChangeRequestsError(err.message || 'Network error loading mentor change requests');
      console.error('Failed to load mentor change requests:', err);
    } finally {
      setChangeRequestsLoading(false);
    }
  };

  const fetchMentorFeedbackList = async () => {
    if (!token) return;
    setFeedbackLoading(true);
    setFeedbackError(null);
    try {
      const res = await fetch(apiUrl('/api/admin/mentor-feedback'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMentorFeedbackList(data.feedback || []);
      } else {
        const errData = await res.json().catch(() => ({}));
        const msg = errData.error || `HTTP ${res.status}: Failed to load feedback`;
        setFeedbackError(msg);
        console.error('Failed to load mentor feedback:', msg);
      }
    } catch (err) {
      setFeedbackError(err.message || 'Network error loading mentor feedback');
      console.error('Failed to load mentor feedback:', err);
    } finally {
      setFeedbackLoading(false);
    }
  };

  const fetchEmailNotifications = async () => {
    if (!token) return;
    setEmailNotifLoading(true);
    setEmailNotifError(null);
    try {
      const params = new URLSearchParams();
      if (emailNotifFilterStatus && emailNotifFilterStatus !== 'all') params.append('status', emailNotifFilterStatus);
      if (emailNotifFilterType && emailNotifFilterType !== 'all') params.append('notification_type', emailNotifFilterType);
      if (emailNotifSearch.trim()) params.append('search', emailNotifSearch.trim());

      const res = await fetch(apiUrl(`/api/admin/email-notifications?${params.toString()}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmailNotifications(data.notifications || []);
        if (data.metrics) setEmailNotifMetrics(data.metrics);
      } else {
        const err = await res.json().catch(() => ({}));
        setEmailNotifError(err.error || 'Failed to load email notifications.');
      }
    } catch (err) {
      setEmailNotifError(err.message || 'Network error loading email notifications.');
    } finally {
      setEmailNotifLoading(false);
    }
  };

  const handleRetryEmailNotification = async (notificationId) => {
    if (!token) return;
    setRetryingNotifId(notificationId);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/email-notifications/${notificationId}/retry`), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Retry failed.');
      setStatusMessage(data.message || 'Notification retried successfully.');
      fetchEmailNotifications();
      if (selectedNotifForDetails && selectedNotifForDetails.id === notificationId) {
        setSelectedNotifForDetails(data.notification || null);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to retry email notification.');
    } finally {
      setRetryingNotifId(null);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setDeptSaving(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/admin/departments'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: newDeptCode, name: newDeptName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage(`Department "${data.department.name}" created successfully!`);
      setAddDeptModalOpen(false);
      setNewDeptCode('');
      setNewDeptName('');
      fetchDepartments();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to create department.');
    } finally {
      setDeptSaving(false);
    }
  };

  const handleRenameDepartment = async (e) => {
    e.preventDefault();
    if (!selectedDeptForRename) return;
    setDeptSaving(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/departments/${selectedDeptForRename.id}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: renameDeptName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage(`Department renamed successfully to "${data.department.name}"!`);
      setRenameDeptModalOpen(false);
      setSelectedDeptForRename(null);
      setRenameDeptName('');
      fetchDepartments();
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to rename department.');
    } finally {
      setDeptSaving(false);
    }
  };

  const handleOpenImpactModal = async (dept) => {
    setSelectedDeptForImpact(dept);
    setDeptImpactData(null);
    setImpactModalOpen(true);
    try {
      const res = await fetch(apiUrl(`/api/admin/departments/${dept.id}/impact`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDeptImpactData(data.impact);
      }
    } catch (err) {
      console.error('Failed to load department impact:', err);
    }
  };

  const handleToggleDepartmentStatus = async () => {
    if (!selectedDeptForImpact) return;
    setDeptTogglingStatus(true);
    setStatusMessage('');
    setErrorMessage('');
    const nextStatus = selectedDeptForImpact.status?.toLowerCase() === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(apiUrl(`/api/admin/departments/${selectedDeptForImpact.id}/status`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMessage(data.message || `Department status updated to ${nextStatus}.`);
      setImpactModalOpen(false);
      setSelectedDeptForImpact(null);
      fetchDepartments();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update department status.');
    } finally {
      setDeptTogglingStatus(false);
    }
  };

  const handleReviewChangeRequest = async (e) => {
    e.preventDefault();
    if (!selectedChangeRequest) return;
    setChangeReviewSubmitting(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/mentor-change-requests/${selectedChangeRequest.id}/respond`), {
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
      setReviewChangeModalOpen(false);
      setSelectedChangeRequest(null);
      setChangeReviewNotes('');
      fetchMentorChangeRequests();
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to respond to mentor change request.');
    } finally {
      setChangeReviewSubmitting(false);
    }
  };

  const fetchAdminData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [dashRes, mentorsRes, studentsRes, logsRes, sessionsRes, facRes, setRes, errRes, overRes] = await Promise.all([
        fetch(apiUrl('/api/admin/dashboard'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/mentors'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/students'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/audit-logs'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/sessions'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/faculty'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/settings/mentor-capacity'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/error-reports'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/admin/reports/overall'), { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (dashRes.ok) {
        const dData = await dashRes.json();
        setDashboardData(dData);
        if (dData.notificationCounts) setNotificationCounts(dData.notificationCounts);
      }
      if (mentorsRes.ok) setMentors((await mentorsRes.json()).mentors || []);
      if (studentsRes.ok) setStudents((await studentsRes.json()).students || []);
      if (logsRes.ok) setAuditLogs((await logsRes.json()).logs || []);
      if (sessionsRes.ok) setSessions((await sessionsRes.json()).sessions || []);
      if (facRes.ok) setFacultyList((await facRes.json()).faculty || []);
      if (setRes.ok) {
        const sData = await setRes.json();
        setCapacitySetting(sData.currentCapacity || 3);
        setInputCapacity(sData.currentCapacity || 3);
      }
      if (errRes.ok) setErrorReports((await errRes.json()).reports || []);
      if (overRes.ok) setOverallReportData((await overRes.json()).report);

      fetchDeptReport(selectedReportDept);
      fetchStudentDirectory();
      fetchAlumniDirectory();
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
      setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  };

  const fetchDeptReport = async (dept) => {
    try {
      const res = await fetch(apiUrl(`/api/admin/reports/department/${encodeURIComponent(dept)}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDeptReportData(data.report);
      }
    } catch (e) {
      console.error('Failed to load department report:', e);
    }
  };

  const fetchStudentDirectory = async () => {
    if (!token) return;
    setStudentDirLoading(true);
    try {
      const params = new URLSearchParams();
      if (studentDirDeptFilter !== 'all') params.append('department', studentDirDeptFilter);
      if (studentDirStatusFilter !== 'all') params.append('status', studentDirStatusFilter);
      if (studentDirSearch.trim()) params.append('search', studentDirSearch.trim());

      const res = await fetch(apiUrl(`/api/admin/reports/students?${params.toString()}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStudentDirList(data.students || []);
        setStudentDirTotal(data.count || 0);
      }
    } catch (e) {
      console.error('Failed to fetch student directory:', e);
    } finally {
      setStudentDirLoading(false);
    }
  };

  const fetchAlumniDirectory = async () => {
    if (!token) return;
    setAlumniDirLoading(true);
    try {
      const params = new URLSearchParams();
      if (alumniDirDeptFilter !== 'all') params.append('department', alumniDirDeptFilter);
      if (alumniDirApprovalFilter !== 'all') params.append('approval', alumniDirApprovalFilter);
      if (alumniDirSearch.trim()) params.append('search', alumniDirSearch.trim());

      const res = await fetch(apiUrl(`/api/admin/reports/mentors?${params.toString()}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAlumniDirList(data.mentors || []);
        setAlumniDirTotal(data.count || 0);
      }
    } catch (e) {
      console.error('Failed to fetch alumni directory:', e);
    } finally {
      setAlumniDirLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchStudentDirectory();
    }
  }, [activeTab, studentDirDeptFilter, studentDirStatusFilter, studentDirSearch]);

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchAlumniDirectory();
    }
  }, [activeTab, alumniDirDeptFilter, alumniDirApprovalFilter, alumniDirSearch]);

  const handleSaveFacultyPermissions = async (facultyId, perms) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/faculty/${facultyId}/permissions`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ permissions: perms })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setFacultyPermissionsModal(null);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const fetchPermissions = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/admin/permissions'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.permissions) setSystemPermissions(data.permissions);
      }
    } catch (err) {
      console.error('Failed to load permissions:', err);
    }
  };

  const handleCreatePermission = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setNewPermissionError('');

    const trimmedName = newPermissionForm.name.trim();
    const trimmedDesc = newPermissionForm.description.trim();

    if (!trimmedName) {
      setNewPermissionError('Permission Name is required.');
      return;
    }
    if (!trimmedDesc) {
      setNewPermissionError('Permission Description is required.');
      return;
    }

    setNewPermissionSaving(true);
    try {
      const res = await fetch(apiUrl('/api/admin/permissions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: trimmedName,
          description: trimmedDesc,
          associated_action: newPermissionForm.associated_action
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create permission.');

      setStatusMessage(`Permission "${data.permission?.name || trimmedName}" created successfully!`);
      setNewPermissionForm({ name: '', description: '', associated_action: 'none' });
      setNewPermissionModalOpen(false);
      await fetchPermissions();
      fetchAdminData();
    } catch (err) {
      setNewPermissionError(err.message);
    } finally {
      setNewPermissionSaving(false);
    }
  };

  const handleOpenEditPermission = (perm) => {
    setEditingPermission(perm);
    setEditPermissionForm({
      name: perm.name || '',
      description: perm.description || '',
      associated_action: perm.associated_action || 'none',
      is_active: perm.is_active !== undefined ? perm.is_active : 1
    });
    setEditPermissionError('');
    setEditPermissionModalOpen(true);
  };

  const handleUpdatePermission = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!editingPermission) return;
    setEditPermissionError('');

    const trimmedName = editPermissionForm.name.trim();
    const trimmedDesc = editPermissionForm.description.trim();

    if (!trimmedName) {
      setEditPermissionError('Permission Name is required.');
      return;
    }
    if (!trimmedDesc) {
      setEditPermissionError('Permission Description is required.');
      return;
    }

    setEditPermissionSaving(true);
    try {
      const res = await fetch(apiUrl(`/api/admin/permissions/${editingPermission.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: trimmedName,
          description: trimmedDesc,
          associated_action: editPermissionForm.associated_action,
          is_active: editPermissionForm.is_active
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update permission.');

      setStatusMessage(`Permission "${trimmedName}" updated successfully!`);
      setEditPermissionModalOpen(false);
      setEditingPermission(null);
      await fetchPermissions();
      fetchAdminData();
    } catch (err) {
      setEditPermissionError(err.message);
    } finally {
      setEditPermissionSaving(false);
    }
  };

  const handleTogglePermissionStatus = async (perm) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/permissions/${perm.id}/toggle-status`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to toggle permission status.');

      setStatusMessage(data.message || 'Permission status updated successfully!');
      await fetchPermissions();
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleUpdateFacultyDept = async (facultyId, newDept) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/faculty/${facultyId}/department`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ department: newDept })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setFacultyDeptModal(null);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleToggleFacultyStatus = async (facultyId, currentStatus) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/faculty/${facultyId}/status`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleResetFacultyPassword = async (facultyId, newPassword) => {
    setStatusMessage('');
    setErrorMessage('');
    if (newPassword && newPassword.trim().length > 0 && newPassword.trim().length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/admin/faculty/${facultyId}/password`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setFacultyPasswordModal(null);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleSaveCapacity = async (newCap, confirmed = false) => {
    setStatusMessage('');
    setErrorMessage('');
    setSettingsSaving(true);
    try {
      const res = await fetch(apiUrl('/api/admin/settings/mentor-capacity'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ capacity: newCap, confirmed })
      });
      const data = await res.json();

      if (res.status === 409 && data.requiresConfirmation) {
        setCapacityWarningModal({
          capacity: newCap,
          affectedMentors: data.affectedMentors
        });
        return;
      }

      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setCapacitySetting(data.capacity);
      setInputCapacity(data.capacity);
      setCapacityWarningModal(null);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleSaveSettings = async (domains) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/admin/settings'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ college_email_domains: domains })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleResolveError = async (reportId, status, notes) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/error-reports/${reportId}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, resolution_notes: notes })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setResolveErrorModal(null);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };


const handleExportAdminReport = async (format) => {
  if (!token) {
    setErrorMessage('Please log in again to download reports.');
    return;
  }

  if (reportMode !== 'overall' && !selectedReportDept) {
    setErrorMessage('Please select a department first.');
    return;
  }

  setErrorMessage('');
  setStatusMessage('');
  setExportLoading(true);

  try {
    const url =
      reportMode === 'overall'
        ? `/api/admin/reports/overall/export?format=${encodeURIComponent(format)}`
        : `/api/admin/reports/department/${encodeURIComponent(selectedReportDept)}/export?format=${encodeURIComponent(format)}`;

    const response = await fetch(apiUrl(url), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      let message = `Download failed (${response.status}).`;

      try {
        const data = await response.json();
        message = data.error || message;
      } catch {
        // Keep the default error message if the response is not JSON.
      }

      throw new Error(message);
    }

    const blob = await response.blob();

    if (blob.size === 0) {
      throw new Error('The server returned an empty report.');
    }

    const extension =
      format === 'excel' || format === 'xlsx' ? 'xlsx' : format;

    const filename =
      `GPREC_${reportMode === 'overall' ? 'Institution' : selectedReportDept.replace(/[^a-zA-Z0-9]/g, '_')}_Report_${new Date().toISOString().slice(0, 10)}.${extension}`;

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    setStatusMessage(`${format.toUpperCase()} report downloaded successfully.`);
  } catch (error) {
    setErrorMessage(error.message || 'Unable to download the report.');
  } finally {
    setExportLoading(false);
  }
};

const handleExportStudentDirectory = async (format) => {
  if (!token) {
    setErrorMessage('Please log in again to download directory.');
    return;
  }

  setErrorMessage('');
  setStatusMessage('');
  setExportLoading(true);

  try {
    const params = new URLSearchParams({ format });
    if (studentDirDeptFilter !== 'all') params.append('department', studentDirDeptFilter);
    if (studentDirStatusFilter !== 'all') params.append('status', studentDirStatusFilter);
    if (studentDirSearch.trim()) params.append('search', studentDirSearch.trim());

    const response = await fetch(apiUrl(`/api/admin/reports/students/export?${params.toString()}`), {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) {
      let message = `Download failed (${response.status}).`;
      try {
        const data = await response.json();
        message = data.error || message;
      } catch {}
      throw new Error(message);
    }

    const blob = await response.blob();
    if (blob.size === 0) throw new Error('The server returned an empty student directory.');

    const extension = format === 'excel' || format === 'xlsx' ? 'xlsx' : format;
    const deptTag = studentDirDeptFilter === 'all' ? 'All_Depts' : studentDirDeptFilter.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `GPREC_Student_Directory_${deptTag}_${new Date().toISOString().slice(0, 10)}.${extension}`;

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    setStatusMessage(`Student Directory (${format.toUpperCase()}) downloaded successfully.`);
  } catch (error) {
    setErrorMessage(error.message || 'Unable to download student directory.');
  } finally {
    setExportLoading(false);
  }
};

const handleExportAlumniDirectory = async (format) => {
  if (!token) {
    setErrorMessage('Please log in again to download directory.');
    return;
  }

  setErrorMessage('');
  setStatusMessage('');
  setExportLoading(true);

  try {
    const params = new URLSearchParams({ format });
    if (alumniDirDeptFilter !== 'all') params.append('department', alumniDirDeptFilter);
    if (alumniDirApprovalFilter !== 'all') params.append('approval', alumniDirApprovalFilter);
    if (alumniDirSearch.trim()) params.append('search', alumniDirSearch.trim());

    const response = await fetch(apiUrl(`/api/admin/reports/mentors/export?${params.toString()}`), {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) {
      let message = `Download failed (${response.status}).`;
      try {
        const data = await response.json();
        message = data.error || message;
      } catch {}
      throw new Error(message);
    }

    const blob = await response.blob();
    if (blob.size === 0) throw new Error('The server returned an empty alumni directory.');

    const extension = format === 'excel' || format === 'xlsx' ? 'xlsx' : format;
    const deptTag = alumniDirDeptFilter === 'all' ? 'All_Depts' : alumniDirDeptFilter.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `GPREC_Alumni_Directory_${deptTag}_${new Date().toISOString().slice(0, 10)}.${extension}`;

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    setStatusMessage(`Alumni Directory (${format.toUpperCase()}) downloaded successfully.`);
  } catch (error) {
    setErrorMessage(error.message || 'Unable to download alumni directory.');
  } finally {
    setExportLoading(false);
  }
};


  const handleMentorApproval = async (mentorId, decision) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/mentors/${mentorId}/approval`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ decision })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  // Open Manual Mentor Assignment Console
  const handleOpenManualAssign = (student) => {
    setSelectedStudentForAssign(student);
    setSelectedMentorForAssign('');
    setAssignmentNotes('');
    setManualAssignModalOpen(true);
  };

  // Submit Manual Assignment
  const handleManualAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStudentForAssign || !selectedMentorForAssign) {
      setErrorMessage('Please select an approved alumni mentor.');
      return;
    }
    setAssigningLoading(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl('/api/admin/assign'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          student_id: selectedStudentForAssign.id,
          mentor_id: parseInt(selectedMentorForAssign, 10),
          notes: assignmentNotes || 'Manually assigned by college administrator.'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setManualAssignModalOpen(false);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to assign mentor.');
    } finally {
      setAssigningLoading(false);
    }
  };

  // Submit Individual Mentor Capacity Update
  const handleUpdateMentorCapacity = async (e) => {
    e.preventDefault();
    if (!selectedMentorForCapacity) return;
    const cap = parseInt(newCapacityInput, 10);
    if (isNaN(cap) || cap < 1) {
      setErrorMessage('Capacity must be a positive integer greater than zero.');
      return;
    }
    setCapacitySaving(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/mentors/${selectedMentorForCapacity.id}/capacity`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ max_mentees: cap })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setCapacityModalOpen(false);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update capacity.');
    } finally {
      setCapacitySaving(false);
    }
  };

  // Open Individual Mentor Capacity Modal
  const handleOpenCapacityModal = (mentor) => {
    setSelectedMentorForCapacity(mentor);
    setNewCapacityInput(mentor.max_mentees || 3);
    setCapacityModalOpen(true);
  };

  // Open Safe Account Deactivation Modal (Two-Step Confirmation)
  const handleOpenDeactivateModal = (user, roleName) => {
    setSelectedUserForDeactivation({ ...user, roleName });
    setDeactivationReason('');
    setDeactivateModalOpen(true);
  };

  // Submit Safe Account Deactivation (Two-Step Confirmation)
  const handleDeactivateUserSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUserForDeactivation) return;
    setDeactivatingLoading(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${selectedUserForDeactivation.id}`), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reason: deactivationReason })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      setDeactivateModalOpen(false);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to deactivate account.');
    } finally {
      setDeactivatingLoading(false);
    }
  };

  // Reactivate Suspended Account
  const handleReactivateUser = async (userId) => {
    setStatusMessage('');
    setErrorMessage('');
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${userId}/reactivate`), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to reactivate account.');
    }
  };

  const handleUnassign = async (studentId) => {
    if (!window.confirm('Are you sure you want to unassign this student from their mentor? The student status will return to Pending Assignment.')) return;
    setStatusMessage('');
    try {
      const res = await fetch(apiUrl('/api/admin/unassign'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ student_id: studentId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handlePublishAnnouncement = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    try {
      const res = await fetch(apiUrl('/api/admin/announcements'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(announcementForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('Official announcement broadcasted to collegiate portal!');
      setAnnouncementForm({ title: '', content: '', target_audience: 'all' });
      fetchAdminData();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    if (!eventForm.date) {
      setErrorMessage('Please select an event date.');
      return;
    }

    const startP = parse12HourTime(eventStartTime);
    const endP = parse12HourTime(eventEndTime);
    const startM = timeToMinutes(startP.hour, startP.minute, startP.period);
    const endM = timeToMinutes(endP.hour, endP.minute, endP.period);
    if (endM <= startM) {
      setErrorMessage('End time must be later than start time.');
      return;
    }

    const submissionForm = {
      ...eventForm,
      time: `${eventStartTime} - ${eventEndTime}`
    };

    try {
      const res = await fetch(apiUrl('/api/admin/events'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(submissionForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setStatusMessage('College event published successfully!');
      setEventModalOpen(false);
      setEventForm({
        title: '',
        description: '',
        date: '',
        time: '04:00 PM - 06:00 PM',
        location: 'Auditorium B & Virtual Stream',
        speaker: '',
        speaker_role: '',
        category: 'Keynote'
      });
      setEventStartTime('04:00 PM');
      setEventEndTime('06:00 PM');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-platinum-200 py-20 text-center">
        <div className="w-10 h-10 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-sm text-secondary-grey font-medium">Loading College Administrator Portal...</p>
      </div>
    );
  }

  // Filtered Students
  const filteredStudents = students.filter(s => {
    if (studentDeptFilter !== 'all' && s.department !== studentDeptFilter) return false;
    if (studentStatusFilter === 'assigned' && !s.mentor_id) return false;
    if (studentStatusFilter === 'unassigned' && s.mentor_id) return false;
    if (studentSearch) {
      const term = studentSearch.toLowerCase();
      const matchName = (s.name || '').toLowerCase().includes(term);
      const matchEmail = (s.college_email || s.email || '').toLowerCase().includes(term);
      const matchPersonalEmail = (s.personal_email || '').toLowerCase().includes(term);
      const matchPhone = (s.phone || '').toLowerCase().includes(term);
      const matchRoll = (s.student_id || '').toLowerCase().includes(term);
      const matchMentor = (s.mentor_name || '').toLowerCase().includes(term);
      if (!matchName && !matchEmail && !matchPersonalEmail && !matchPhone && !matchRoll && !matchMentor) return false;
    }
    return true;
  });

  const totalStudentPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const paginatedStudents = filteredStudents.slice((studentPage - 1) * PAGE_SIZE, studentPage * PAGE_SIZE);

  // Filtered Mentors
  const filteredMentors = mentors.filter(m => {
    if (mentorDeptFilter !== 'all' && m.department !== mentorDeptFilter) return false;
    if (mentorApprovalFilter !== 'all' && m.approval_status !== mentorApprovalFilter) return false;
    if (mentorSearch) {
      const term = mentorSearch.toLowerCase();
      const matchName = (m.name || '').toLowerCase().includes(term);
      const matchEmail = (m.college_email || m.email || '').toLowerCase().includes(term);
      const matchPersonalEmail = (m.personal_email || '').toLowerCase().includes(term);
      const matchPhone = (m.phone || '').toLowerCase().includes(term);
      const matchCompany = (m.company || '').toLowerCase().includes(term);
      const matchRole = (m.job_role || '').toLowerCase().includes(term);
      if (!matchName && !matchEmail && !matchPersonalEmail && !matchPhone && !matchCompany && !matchRole) return false;
    }
    return true;
  });

  const totalMentorPages = Math.max(1, Math.ceil(filteredMentors.length / PAGE_SIZE));
  const paginatedMentors = filteredMentors.slice((mentorPage - 1) * PAGE_SIZE, mentorPage * PAGE_SIZE);

  const m = dashboardData?.metrics || {};

  // Overview and Assignments calculations
  const assignedStudentsList = students.filter(s => s.mentor_id);
  const unassignedStudentsList = students.filter(s => !s.mentor_id);
  const pendingMentorsList = mentors.filter(me => me.approval_status === 'pending');
  const pendingChangeRequestsList = changeRequests.filter(r => r.status === 'Pending');

  const filteredOverviewAssignments = assignedStudentsList.filter(s => {
    if (overviewDept !== 'all' && s.department !== overviewDept) return false;
    if (overviewSearch.trim()) {
      const q = overviewSearch.toLowerCase();
      const matchStudent = (s.name || '').toLowerCase().includes(q);
      const matchRoll = (s.student_id || s.roll_number || s.student_roll || '').toLowerCase().includes(q);
      const matchMentor = (s.mentor_name || '').toLowerCase().includes(q);
      const matchDept = (s.department || '').toLowerCase().includes(q);
      if (!matchStudent && !matchRoll && !matchMentor && !matchDept) return false;
    }
    return true;
  });

  const OVERVIEW_ASSIGNMENT_PAGE_SIZE = 5;
  const totalOverviewAssignmentPages = Math.max(1, Math.ceil(filteredOverviewAssignments.length / OVERVIEW_ASSIGNMENT_PAGE_SIZE));
  const paginatedOverviewAssignments = filteredOverviewAssignments.slice(
    (overviewPage - 1) * OVERVIEW_ASSIGNMENT_PAGE_SIZE,
    overviewPage * OVERVIEW_ASSIGNMENT_PAGE_SIZE
  );

  // Exact 10 navigation items in exact required order with dynamic unseen notification counts
  const navItems = [
    {
      id: 'overview',
      label: 'Administrative Overview',
      icon: LayoutDashboard,
      isActive: activeTab === 'overview',
      onClick: () => setActiveTab('overview')
    },
    {
      id: 'students',
      label: 'Students Directory',
      icon: Users,
      badge: notificationCounts.students > 0 ? notificationCounts.students : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'students' || activeTab === 'users',
      onClick: () => { setActiveTab('students'); setStudentPage(1); markSectionSeen('students'); }
    },
    {
      id: 'mentors',
      label: 'Alumni Mentors',
      icon: Briefcase,
      badge: notificationCounts.mentors > 0 ? notificationCounts.mentors : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'mentors',
      onClick: () => { setActiveTab('mentors'); setMentorPage(1); markSectionSeen('mentors'); }
    },
    {
      id: 'assignments',
      label: 'Mentor Assignments',
      icon: UserCheck,
      badge: notificationCounts.assignments > 0 ? notificationCounts.assignments : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'assignments',
      onClick: () => { setActiveTab('assignments'); markSectionSeen('assignments'); }
    },
    {
      id: 'matching',
      label: 'Mentor & Mentee Matching',
      icon: Sliders,
      badge: notificationCounts.matching > 0 ? notificationCounts.matching : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'matching',
      onClick: () => { setActiveTab('matching'); markSectionSeen('matching'); }
    },
    {
      id: 'approvals',
      label: 'Pending Mentor Approvals',
      icon: Clock,
      badge: notificationCounts.approvals > 0 ? notificationCounts.approvals : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'approvals',
      onClick: () => { setActiveTab('approvals'); markSectionSeen('approvals'); }
    },
    {
      id: 'change_requests',
      label: 'Mentor Change Requests',
      icon: RefreshCw,
      badge: notificationCounts.change_requests > 0 ? notificationCounts.change_requests : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: activeTab === 'change_requests',
      onClick: () => { setActiveTab('change_requests'); markSectionSeen('change_requests'); }
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: FileSpreadsheet,
      isActive: activeTab === 'reports',
      onClick: () => setActiveTab('reports')
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      badge: notificationCounts.feedback > 0 ? notificationCounts.feedback : undefined,
      badgeColor: 'bg-amber-400 text-amber-950 font-bold',
      isActive: ['settings', 'faculty', 'departments', 'mentor_feedback', 'email_notifications', 'sessions', 'announcements', 'audit', 'error_reports'].includes(activeTab),
      onClick: () => setActiveTab('settings')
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
              <ShieldCheck className="w-5 h-5 text-lavender-300" />
              <span className="font-bold text-sm text-white">Admin Navigation</span>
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

      {/* Desktop Left-Side Vertical Sidebar (Starts directly below header, fixed/sticky, exactly 10 items) */}
      <aside className="w-64 xl:w-72 bg-mocha-600 text-white shrink-0 md:sticky md:top-16 md:h-[calc(100vh-4rem)] md:overflow-y-auto border-r border-mocha-700/60 shadow-md flex-col justify-between hidden md:flex">
        <div className="p-3.5 space-y-4">
          {/* Admin Header Badge inside Sidebar */}
          <div className="p-3 bg-mocha-700/70 rounded-xl border border-white/10 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-mocha-800 border border-white/20 flex items-center justify-center text-lavender-300 shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5 text-lavender-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-white truncate block">Admin Console</span>
                <span className="text-[9px] bg-lavender-300 text-mocha-900 font-extrabold px-1.5 py-0.2 rounded uppercase">
                  Master
                </span>
              </div>
              <span className="text-[10px] text-lavender-200 truncate block">
                {user?.name || 'Administrator'}
              </span>
            </div>
          </div>

          {/* Navigation Items (Exact 10 in order) */}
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
        {/* Mobile Navigation Toggle (Inside Dashboard Content Area, NOT in header) */}
        <div className="md:hidden flex items-center justify-between bg-white p-3 rounded-xl border border-platinum-300 shadow-xs">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-mocha-600 flex items-center justify-center text-lavender-300 font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-lavender-300" />
            </div>
            <div>
              <span className="text-xs font-bold text-charcoal block leading-tight">Admin Console</span>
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

        {/* TAB 1: ADMINISTRATIVE OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* a. Dashboard Header */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-platinum-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5">
                <div className="w-12 h-12 rounded-xl bg-mocha-600 flex items-center justify-center text-lavender-300 font-extrabold text-xl shadow-xs shrink-0">
                  <ShieldCheck className="w-6 h-6 text-lavender-300" />
                </div>
                <div>
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-charcoal leading-tight">
                      Administrative Overview
                    </h1>
                    <span className="text-[10px] bg-lavender-300 text-mocha-900 font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                      Institutional Master Admin
                    </span>
                  </div>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    G. Pulla Reddy Engineering College (Autonomous), Kurnool • Directorate of Alumni Affairs
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3 self-start md:self-auto">
                <div className="text-right hidden sm:block">
                  <span className="text-[10px] uppercase font-bold text-mutedGrey block">System Status</span>
                  <span className="text-xs font-semibold text-emerald-700 flex items-center justify-end space-x-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Last synced: {lastSyncedTime}</span>
                  </span>
                </div>
                <button
                  onClick={() => setEventModalOpen(true)}
                  className="bg-mocha-600 hover:bg-mocha-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition shadow-xs flex items-center space-x-1.5"
                >
                  <Plus className="w-3.5 h-3.5 text-lavender-300" />
                  <span>Create Event</span>
                </button>
                <button
                  onClick={fetchAdminData}
                  className="p-2 bg-platinum-100 hover:bg-platinum-200 text-charcoal rounded-xl border border-platinum-300 transition"
                  title="Refresh database records"
                >
                  <RefreshCw className={`w-4 h-4 text-mocha-700 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* b. 4 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Total Students */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Total Students</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {m.total_students || students.length || 0}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{assignedStudentsList.length} currently paired</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-mocha-50 text-mocha-700 flex items-center justify-center shrink-0 border border-mocha-100">
                  <GraduationCap className="w-6 h-6 text-mocha-600" />
                </div>
              </div>

              {/* Card 2: Total Alumni Mentors */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Total Alumni Mentors</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1 block">
                    {m.total_mentors || mentors.length || 0}
                  </span>
                  <span className="text-[11px] text-mocha-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>{mentors.filter(me => me.approval_status === 'approved').length} verified alumni</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-lavender-100 text-mocha-900 flex items-center justify-center shrink-0 border border-lavender-200">
                  <Briefcase className="w-6 h-6 text-mocha-700" />
                </div>
              </div>

              {/* Card 3: Active Assignments */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Active Assignments</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-emerald-800 mt-1 block">
                    {m.active_assignments || assignedStudentsList.length || 0}
                  </span>
                  <span className="text-[11px] text-secondary-grey font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>1:1 Mentee-Mentor pairs</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
                  <UserCheck className="w-6 h-6 text-emerald-600" />
                </div>
              </div>

              {/* Card 4: Pending Approvals */}
              <div className="college-card p-5 border border-platinum-300 bg-white hover:border-mocha-300 transition shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-mutedGrey uppercase tracking-wider block">Pending Approvals</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-amber-800 mt-1 block">
                    {m.pending_mentor_approvals || pendingMentorsList.length || 0}
                  </span>
                  <span className="text-[11px] text-amber-700 font-medium mt-1 flex items-center space-x-1">
                    <span>●</span>
                    <span>Requires review</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
                  <Clock className="w-6 h-6 text-amber-600" />
                </div>
              </div>
            </div>

            {/* Secondary Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-platinum-300 flex items-center justify-between shadow-2xs">
                <span className="text-secondary-grey font-medium">Unassigned Students</span>
                <span className="font-extrabold text-mocha-900 bg-lavender-100 px-2 py-0.5 rounded">
                  {m.unassigned_students || unassignedStudentsList.length || 0}
                </span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-platinum-300 flex items-center justify-between shadow-2xs">
                <span className="text-secondary-grey font-medium">Upcoming Sessions</span>
                <span className="font-extrabold text-charcoal">{m.upcoming_sessions || 0}</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-platinum-300 flex items-center justify-between shadow-2xs">
                <span className="text-secondary-grey font-medium">Completed Sessions</span>
                <span className="font-extrabold text-charcoal">{m.completed_sessions || 0}</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-platinum-300 flex items-center justify-between shadow-2xs">
                <span className="text-secondary-grey font-medium">Avg Mentorship Rating</span>
                <span className="font-extrabold text-mocha-700 flex items-center">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 mr-1" />
                  {m.average_rating || 5.0}★
                </span>
              </div>
            </div>

            {/* c. Mentorship Overview Breakdown & Action Needed Alerts */}
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-platinum-200 pb-3">
                <div>
                  <h3 className="font-bold text-base text-charcoal">Mentorship Distribution & Progress</h3>
                  <p className="text-xs text-secondary-grey">
                    Real-time breakdown of assigned, pending, and unassigned students across all programs
                  </p>
                </div>
                <div className="flex items-center space-x-3 text-xs">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                    <span className="text-secondary-grey font-medium">Assigned ({assignedStudentsList.length})</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                    <span className="text-secondary-grey font-medium">Unassigned ({unassignedStudentsList.length})</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-mocha-500"></span>
                    <span className="text-secondary-grey font-medium">Pending Mentors ({pendingMentorsList.length})</span>
                  </span>
                </div>
              </div>

              {/* Multi-colored Visual Distribution Bar */}
              {(() => {
                const totalStudentsCount = Math.max(1, students.length);
                const assignedPct = Math.round((assignedStudentsList.length / totalStudentsCount) * 100);
                const unassignedPct = 100 - assignedPct;
                return (
                  <div className="space-y-2">
                    <div className="w-full h-3.5 bg-platinum-100 rounded-full overflow-hidden flex border border-platinum-200">
                      <div
                        style={{ width: `${assignedPct}%` }}
                        className="bg-emerald-600 transition-all duration-500"
                        title={`Assigned: ${assignedPct}%`}
                      />
                      <div
                        style={{ width: `${unassignedPct}%` }}
                        className="bg-amber-400 transition-all duration-500"
                        title={`Unassigned: ${unassignedPct}%`}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-mutedGrey font-medium">
                      <span>{assignedPct}% of enrolled students matched with mentors</span>
                      <span>{unassignedStudentsList.length} students awaiting assignment</span>
                    </div>
                  </div>
                );
              })()}

              {/* Action Needed Alerts */}
              <div className="space-y-3 pt-1">
                {/* Alert 1: Pending Mentor Approvals */}
                {dashboardData?.pendingMentors?.length > 0 && (
                  <div className="p-4 border-l-4 border-l-amber-500 border border-platinum-200 bg-amber-50/50 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <h4 className="font-bold text-xs text-charcoal">
                          Action Required: {dashboardData.pendingMentors.length} New Alumni Mentor Registration(s) Awaiting Verification
                        </h4>
                      </div>
                      <button
                        onClick={() => setActiveTab('approvals')}
                        className="text-xs font-bold text-mocha-700 hover:text-mocha-900 underline"
                      >
                        Go to Approvals Tab →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {dashboardData.pendingMentors.slice(0, 4).map((p) => (
                        <div key={p.id} className="p-3 bg-white rounded-lg border border-platinum-200 flex items-center justify-between">
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-xs text-charcoal block truncate">{p.name}</span>
                            <span className="text-[11px] text-secondary-grey block truncate">{p.job_role} • {p.company}</span>
                            <span className="text-[10px] text-mutedGrey">{p.department} ({p.years_of_experience} yrs exp)</span>
                          </div>
                          <div className="flex items-center space-x-1.5 shrink-0">
                            <button
                              onClick={() => handleMentorApproval(p.id, 'approved')}
                              className="text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-1 rounded shadow-2xs"
                            >
                              Approve ✓
                            </button>
                            <button
                              onClick={() => handleMentorApproval(p.id, 'rejected')}
                              className="text-[11px] bg-red-100 hover:bg-red-200 text-red-700 font-semibold px-2 py-1 rounded"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Alert 2: Pending Mentor Change Requests */}
                {pendingChangeRequestsList.length > 0 && (
                  <div className="p-4 border-l-4 border-l-mocha-500 border border-platinum-200 bg-lavender-50/50 rounded-xl flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <RefreshCw className="w-4 h-4 text-mocha-600 shrink-0" />
                      <h4 className="font-bold text-xs text-charcoal">
                        {pendingChangeRequestsList.length} Student Reassignment Request(s) Pending Review
                      </h4>
                    </div>
                    <button
                      onClick={() => setActiveTab('change_requests')}
                      className="text-xs font-bold text-mocha-700 hover:text-mocha-900 underline"
                    >
                      Review Requests →
                    </button>
                  </div>
                )}

                {/* Alert 3: Unassigned Students */}
                {unassignedStudentsList.length > 0 && (
                  <div className="p-4 border-l-4 border-l-mocha-500 border border-platinum-200 bg-platinum-50 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <UserCheck className="w-4 h-4 text-mocha-600 shrink-0" />
                        <h4 className="font-bold text-xs text-charcoal">
                          {unassignedStudentsList.length} Student(s) Awaiting Mentor Matching
                        </h4>
                      </div>
                      <button
                        onClick={() => setActiveTab('matching')}
                        className="text-xs font-bold text-mocha-700 hover:text-mocha-900 underline"
                      >
                        Open Matching Console →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* d. Recent Activity: Audit Logs Trail */}
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-3">
              <div className="flex items-center justify-between border-b border-platinum-200 pb-3">
                <h3 className="font-bold text-sm text-charcoal flex items-center space-x-2">
                  <History className="w-4 h-4 text-mocha-500" />
                  <span>Recent Administrative Activity Trail</span>
                </h3>
                <button
                  onClick={() => setActiveTab('audit')}
                  className="text-xs font-bold text-mocha-700 hover:text-mocha-900 underline"
                >
                  View Full Audit Log ({auditLogs.length}) →
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {auditLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="p-2.5 bg-platinum-50 rounded-lg border border-platinum-200 text-xs flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-mocha-700 uppercase text-[10px] bg-platinum-200 px-1.5 py-0.5 rounded mr-2 shrink-0">
                        {log.action_type}
                      </span>
                      <span className="text-charcoal font-medium">{log.description}</span>
                    </div>
                    <span className="text-[10px] text-mutedGrey shrink-0 ml-3">
                      {log.created_at?.split(' ')[1] || log.created_at?.split('T')[1]?.slice(0, 5)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* e. Recent Mentor Assignments Table */}
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
                <div>
                  <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                    <UserCheck className="w-5 h-5 text-mocha-600" />
                    <span>Recent Mentor Assignments</span>
                  </h3>
                  <p className="text-xs text-secondary-grey">
                    Verified pairings of students with primary alumni mentors across all engineering branches.
                  </p>
                </div>

                {/* Filtering controls */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-mutedGrey absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={overviewSearch}
                      onChange={(e) => { setOverviewSearch(e.target.value); setOverviewPage(1); }}
                      placeholder="Search student or mentor..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-platinum-50 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 w-full sm:w-48"
                    />
                  </div>
                  <select
                    value={overviewDept}
                    onChange={(e) => { setOverviewDept(e.target.value); setOverviewPage(1); }}
                    className="text-xs p-1.5 bg-platinum-50 rounded-lg border border-platinum-300 text-charcoal focus:outline-none focus:border-mocha-500"
                  >
                    <option value="all">All Departments</option>
                    {departmentsList.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Table */}
              {filteredOverviewAssignments.length === 0 ? (
                <div className="p-8 text-center text-xs text-secondary-grey bg-platinum-50 rounded-xl">
                  No mentor assignments match the current search or department filter.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-platinum-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                        <th className="p-3 font-bold">Student Name</th>
                        <th className="p-3 font-bold">Roll Number</th>
                        <th className="p-3 font-bold">Assigned Mentor</th>
                        <th className="p-3 font-bold">Department</th>
                        <th className="p-3 font-bold">Status</th>
                        <th className="p-3 font-bold">Assigned Date</th>
                        <th className="p-3 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-platinum-200">
                      {paginatedOverviewAssignments.map((s) => (
                        <tr key={s.id} className="hover:bg-platinum-50 transition">
                          <td className="p-3 font-bold text-charcoal flex items-center space-x-2">
                            <div className="w-7 h-7 rounded-full bg-mocha-100 text-mocha-900 font-bold flex items-center justify-center text-xs">
                              {s.name?.charAt(0) || 'S'}
                            </div>
                            <span>{s.name}</span>
                          </td>
                          <td className="p-3 font-mono text-mutedGrey text-[11px]">
                            {s.student_id || s.roll_number || s.student_roll || 'N/A'}
                          </td>
                          <td className="p-3">
                            <span className="font-semibold text-mocha-700 block">{s.mentor_name}</span>
                            <span className="text-[10px] text-mutedGrey">{s.mentor_job_role || 'Mentor'} • {s.mentor_company || 'Alumni'}</span>
                          </td>
                          <td className="p-3 font-medium text-secondary-grey">{s.department}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Active
                            </span>
                          </td>
                          <td className="p-3 text-mutedGrey text-[11px]">
                            {s.assigned_at?.split(' ')[0] || 'Active'}
                          </td>
                          <td className="p-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              onClick={() => handleOpenManualAssign(s)}
                              className="text-mocha-600 hover:text-mocha-800 hover:underline font-semibold"
                            >
                              Reassign Mentor
                            </button>
                            <button
                              onClick={() => handleUnassign(s.id)}
                              className="text-red-600 hover:text-red-800 hover:underline"
                            >
                              Unassign
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {totalOverviewAssignmentPages > 1 && (
                <div className="flex items-center justify-between text-xs pt-2">
                  <span className="text-secondary-grey">
                    Showing {(overviewPage - 1) * OVERVIEW_ASSIGNMENT_PAGE_SIZE + 1} to {Math.min(overviewPage * OVERVIEW_ASSIGNMENT_PAGE_SIZE, filteredOverviewAssignments.length)} of {filteredOverviewAssignments.length} assignments
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => setOverviewPage(p => Math.max(1, p - 1))}
                      disabled={overviewPage === 1}
                      className="px-2.5 py-1 rounded bg-platinum-100 disabled:opacity-40 text-charcoal hover:bg-platinum-200 transition font-medium"
                    >
                      Previous
                    </button>
                    <span className="px-2 font-bold text-mocha-700">
                      {overviewPage} / {totalOverviewAssignmentPages}
                    </span>
                    <button
                      onClick={() => setOverviewPage(p => Math.min(totalOverviewAssignmentPages, p + 1))}
                      disabled={overviewPage === totalOverviewAssignmentPages}
                      className="px-2.5 py-1 rounded bg-platinum-100 disabled:opacity-40 text-charcoal hover:bg-platinum-200 transition font-medium"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MENTOR ASSIGNMENTS CONSOLE */}
        {activeTab === 'assignments' && (
          <div className="space-y-6">
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
                    <UserCheck className="w-5 h-5 text-mocha-600" />
                    <span>Active Mentor-Student Pairings</span>
                  </h2>
                  <p className="text-xs text-secondary-grey">
                    Overview and management of all active student-mentor pairings across all college engineering departments.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('matching')}
                  className="text-xs font-bold text-white bg-mocha-600 hover:bg-mocha-700 px-3.5 py-1.5 rounded-xl transition shadow-xs flex items-center space-x-1.5 self-start sm:self-auto"
                >
                  <Sliders className="w-3.5 h-3.5 text-lavender-300" />
                  <span>Open Match Engine ({m.unassigned_students || dashboardData?.unassignedStudents?.length || 0} Unassigned) →</span>
                </button>
              </div>

              {/* Rules Banner */}
              <div className="p-4 bg-lavender-50 border border-lavender-200 rounded-xl text-xs text-mocha-900 flex items-start space-x-2.5">
                <ShieldCheck className="w-5 h-5 text-mocha-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">Critical Mentor Assignment Rules:</strong>
                  <span>1. One approved mentor guides 2–3 students. 2. Each student has exactly one primary mentor. 3. Mentor capacity is strictly checked before confirming assignment.</span>
                </div>
              </div>

              {/* Active Assignments Table */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="font-bold text-sm text-charcoal">
                    Active Pairings List ({students.filter(s => s.mentor_id).length})
                  </h3>
                </div>

                <div className="overflow-x-auto rounded-xl border border-platinum-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                        <th className="p-3 font-bold">Student</th>
                        <th className="p-3 font-bold">Department</th>
                        <th className="p-3 font-bold">Assigned Mentor</th>
                        <th className="p-3 font-bold">Company & Role</th>
                        <th className="p-3 font-bold">Assigned On</th>
                        <th className="p-3 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-platinum-200">
                      {students.filter(s => s.mentor_id).map((s) => (
                        <tr key={s.id} className="hover:bg-platinum-50">
                          <td className="p-3 font-semibold text-charcoal">
                            {s.name}
                            <span className="block text-[10px] text-mutedGrey font-mono">{s.student_id}</span>
                          </td>
                          <td className="p-3 text-secondary-grey">{s.department}</td>
                          <td className="p-3 font-semibold text-mocha-700">
                            {s.mentor_name}
                          </td>
                          <td className="p-3 text-secondary-grey">
                            {s.mentor_job_role} at {s.mentor_company}
                          </td>
                          <td className="p-3 text-mutedGrey">
                            {s.assigned_at?.split(' ')[0] || 'Active'}
                          </td>
                          <td className="p-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              onClick={() => handleOpenManualAssign(s)}
                              className="text-mocha-600 hover:underline font-semibold"
                            >
                              Reassign Mentor
                            </button>
                            <button
                              onClick={() => handleUnassign(s.id)}
                              className="text-red-600 hover:underline"
                            >
                              Unassign
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: MENTOR & MENTEE MATCHING ENGINE */}
        {activeTab === 'matching' && (
          <div className="space-y-6">
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
                    <Sliders className="w-5 h-5 text-mocha-600" />
                    <span>Mentor & Mentee Matching Engine</span>
                  </h2>
                  <p className="text-xs text-secondary-grey">
                    Smart matching console to pair enrolled students with verified alumni mentors based on discipline, career aspirations, and mentor capacity.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('assignments')}
                  className="text-xs font-bold text-mocha-700 hover:text-mocha-900 border border-mocha-300 bg-mocha-50 hover:bg-mocha-100 px-3.5 py-1.5 rounded-xl transition flex items-center space-x-1.5 self-start sm:self-auto"
                >
                  <UserCheck className="w-3.5 h-3.5 text-mocha-600" />
                  <span>View Active Pairings ({assignedStudentsList.length}) →</span>
                </button>
              </div>

              {/* Rules Guidelines */}
              <div className="p-4 bg-lavender-50 border border-lavender-200 rounded-xl text-xs text-mocha-900 flex items-start space-x-3">
                <ShieldCheck className="w-5 h-5 text-mocha-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <strong className="block font-bold">Institutional Assignment Guidelines:</strong>
                  <p className="text-[11px] leading-relaxed">
                    1. Verified alumni mentors guide 2–3 students concurrently according to institutional capacity policy.<br />
                    2. Each student is assigned exactly one primary mentor.<br />
                    3. Mentor capacity and department compatibility are strictly verified before confirming assignments.
                  </p>
                </div>
              </div>
            </div>

            {/* Unassigned Students Queue */}
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                  <span>Unassigned Students Queue</span>
                  <span className="text-xs bg-amber-100 text-amber-900 font-bold px-2.5 py-0.5 rounded-full">
                    {unassignedStudentsList.length} Awaiting Match
                  </span>
                </h3>
              </div>

              {unassignedStudentsList.length === 0 ? (
                <div className="p-6 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center space-x-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-bold block">All Students Matched!</span>
                    <span>Every currently enrolled student has been assigned to a primary alumni mentor.</span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {unassignedStudentsList.map((s) => (
                    <div key={s.id} className="p-4 bg-platinum-50 hover:bg-platinum-100 rounded-xl border border-platinum-200 flex flex-col md:flex-row md:items-center justify-between gap-4 transition">
                      <div className="space-y-1.5">
                        <div className="flex items-center space-x-2">
                          <h4 className="font-bold text-sm text-charcoal">{s.name}</h4>
                          <span className="text-[10px] font-mono text-mutedGrey bg-white px-2 py-0.5 rounded border border-platinum-300">
                            {s.student_id || s.roll_number || 'N/A'}
                          </span>
                          <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                            Needs Mentor
                          </span>
                        </div>
                        <p className="text-xs text-mutedGrey">
                          <strong className="text-charcoal">{s.department}</strong> • Year: {s.academic_year || 'N/A'} • Preferred Mode: {s.preferred_meeting_mode || 'Hybrid'}
                        </p>
                        <div className="text-xs text-secondary-grey flex flex-wrap gap-2">
                          <span className="bg-white px-2 py-0.5 rounded border border-platinum-200 text-[11px]">
                            <strong>Aspirations:</strong> {s.career_interests || 'General Engineering'}
                          </span>
                          <span className="bg-white px-2 py-0.5 rounded border border-platinum-200 text-[11px]">
                            <strong>Focus Skills:</strong> {s.skills_to_develop || 'Technical and Professional Growth'}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleOpenManualAssign(s)}
                        className="bg-mocha-600 hover:bg-mocha-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition flex items-center space-x-1.5 self-start md:self-auto shrink-0"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-lavender-300" />
                        <span>Assign Mentor →</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Available Mentors with Open Capacity */}
            <div className="college-card p-6 border border-platinum-300 bg-white space-y-4">
              <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                <span>Verified Mentors with Available Capacity</span>
                <span className="text-xs bg-emerald-100 text-emerald-900 font-bold px-2.5 py-0.5 rounded-full">
                  {mentors.filter(me => me.approval_status === 'approved' && ((me.active_mentees || 0) < (me.max_capacity || 3))).length} Available
                </span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {mentors
                  .filter(me => me.approval_status === 'approved' && ((me.active_mentees || 0) < (me.max_capacity || 3)))
                  .slice(0, 6)
                  .map((me) => (
                    <div key={me.id} className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200 space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="font-bold text-xs text-charcoal block">{me.name}</span>
                          <span className="text-[11px] text-mocha-700 font-medium block">{me.job_role} • {me.company}</span>
                        </div>
                        <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                          {me.active_mentees || 0} / {me.max_capacity || 3} Slots
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-mutedGrey pt-1 border-t border-platinum-200">
                        <span>{me.department}</span>
                        <span>{me.years_of_experience ? `${me.years_of_experience} yrs exp` : 'Alumni'}</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PENDING APPROVALS */}
        {activeTab === 'approvals' && (
          <div className="college-card p-6 border border-platinum-300 space-y-4">
            <h2 className="text-lg font-bold text-charcoal">Pending Alumni Mentor Applications</h2>
            <p className="text-xs text-secondary-grey">
              Review qualifications, graduation records, and professional backgrounds before granting verified mentor status.
            </p>

            {mentors.filter(m => m.approval_status === 'pending').length === 0 ? (
              <div className="p-8 text-center bg-platinum-100 rounded-xl border border-platinum-200 text-xs text-mutedGrey">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <span>No pending mentor applications. All mentor registrations have been processed.</span>
              </div>
            ) : (
              <div className="space-y-4">
                {mentors.filter(m => m.approval_status === 'pending').map((m) => (
                  <div key={m.id} className="p-6 bg-platinum-100 rounded-xl border border-platinum-200 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-base text-charcoal">{m.name}</h4>
                        <p className="text-xs text-mocha-700 font-semibold">
                          {m.job_role} at {m.company} ({m.industry})
                        </p>
                        <p className="text-[11px] text-mutedGrey">
                          {m.department} • Graduated {m.graduation_year} ({m.years_of_experience} years professional experience)
                        </p>
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleMentorApproval(m.id, 'approved')}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-2xs transition"
                        >
                          Approve Mentor Application ✓
                        </button>
                        <button
                          onClick={() => handleMentorApproval(m.id, 'rejected')}
                          className="bg-red-100 hover:bg-red-200 text-red-700 font-semibold text-xs px-4 py-2 rounded-lg transition"
                        >
                          Reject
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-secondary-grey leading-relaxed bg-white p-3 rounded-lg border border-platinum-200">
                      <strong>Bio:</strong> {m.bio}
                    </p>

                    <div className="text-xs text-secondary-grey flex flex-wrap gap-4 pt-1">
                      <span><strong>Areas of Expertise:</strong> {m.areas_of_expertise}</span>
                      <span><strong>Mentoring Topics:</strong> {m.preferred_mentoring_topics}</span>
                      <span><strong>Schedule:</strong> {m.availability_schedule}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: STUDENTS DIRECTORY */}
        {(activeTab === 'students' || activeTab === 'users') && (
          <div className="space-y-6">
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
                <div>
                  <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                    <span>Registered Students Directory</span>
                    <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-2 py-0.5 rounded-full">
                      {filteredStudents.length} of {students.length} Total
                    </span>
                  </h3>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Official collegiate student records with academic credentials, verified contact channels, and mentor assignment status.
                  </p>
                </div>
              </div>

              {/* Filters & Search Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
                <div className="relative">
                  <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => { setStudentSearch(e.target.value); setStudentPage(1); }}
                    placeholder="Search name, roll no, email, phone..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <select
                    value={studentDeptFilter}
                    onChange={(e) => { setStudentDeptFilter(e.target.value); setStudentPage(1); }}
                    className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                  >
                    <option value="all">All Departments</option>
                    {departmentsList.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <select
                    value={studentStatusFilter}
                    onChange={(e) => { setStudentStatusFilter(e.target.value); setStudentPage(1); }}
                    className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                  >
                    <option value="all">All Mentorship Statuses</option>
                    <option value="assigned">Assigned / Matched</option>
                    <option value="unassigned">Unassigned (Pending Match)</option>
                  </select>
                </div>
              </div>

              {/* Students Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                      <th className="p-3 font-bold">Student Name</th>
                      <th className="p-3 font-bold">College Email</th>
                      <th className="p-3 font-bold">Phone Number</th>
                      <th className="p-3 font-bold">Department & Year/Section</th>
                      <th className="p-3 font-bold">Verification & Status</th>
                      <th className="p-3 font-bold">Mentorship Status</th>
                      <th className="p-3 font-bold text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-platinum-200">
                    {paginatedStudents.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="p-6 text-center text-secondary-grey text-xs">
                          No student records match the search keywords and active filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedStudents.map((s) => (
                        <tr key={s.id} className="hover:bg-platinum-50">
                          <td className="p-3 font-semibold text-charcoal">
                            <div>{s.name}</div>
                            <span className="text-[10px] text-mutedGrey font-mono">Roll: {s.student_id}</span>
                          </td>
                          <td className="p-3 text-secondary-grey">
                            <div>{s.college_email || s.email}</div>
                            {s.personal_email && <span className="text-[10px] text-mutedGrey">{s.personal_email}</span>}
                          </td>
                          <td className="p-3 text-secondary-grey font-mono">
                            {s.phone || <span className="text-mutedGrey italic">—</span>}
                          </td>
                          <td className="p-3 text-secondary-grey">
                            <div className="font-medium text-charcoal">{s.department}</div>
                            <span className="text-[10px] text-mutedGrey">{s.academic_year} • Sec {s.section || 'A'}</span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1 items-start">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
                                s.verification_status === 'Verified'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : s.verification_status === 'Rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : s.verification_status === 'Needs Review'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-platinum-200 text-charcoal'
                              }`}>
                                {s.verification_status || 'Verified'}
                              </span>
                              {(s.user_status === 'suspended' || s.status === 'suspended') ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                                  Suspended
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                                  Active
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-3">
                            {s.mentor_name ? (
                              <div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 inline-flex items-center space-x-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Matched</span>
                                </span>
                                <div className="text-[11px] font-semibold text-mocha-700 mt-0.5">
                                  {s.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                                </div>
                                {s.mentor_company && (
                                  <span className="text-[10px] text-mutedGrey block">{s.mentor_company}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 inline-flex items-center space-x-1">
                                <Clock className="w-3 h-3" />
                                <span>Pending Match</span>
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center space-x-1 whitespace-nowrap">
                            <button
                              onClick={() => setProfileModalData({ type: 'student', person: s })}
                              className="text-[11px] bg-lavender-200 hover:bg-lavender-300 text-mocha-900 font-semibold px-2 py-1 rounded transition shadow-2xs"
                            >
                              Profile
                            </button>
                            {!s.mentor_id && (
                              <button
                                onClick={() => handleOpenManualAssign(s)}
                                className="text-[11px] bg-mocha-500 hover:bg-mocha-600 text-white font-semibold px-2 py-1 rounded transition shadow-2xs"
                              >
                                Assign Mentor
                              </button>
                            )}
                            {(s.user_status === 'suspended' || s.status === 'suspended') ? (
                              <button
                                onClick={() => handleReactivateUser(s.id)}
                                className="text-[11px] bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold px-2 py-1 rounded transition"
                              >
                                Reactivate
                              </button>
                            ) : (
                              <button
                                onClick={() => handleOpenDeactivateModal(s, 'Student')}
                                className="text-[11px] bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold px-2 py-1 rounded transition"
                              >
                                Deactivate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Student Pagination */}
              {totalStudentPages > 1 && (
                <div className="flex items-center justify-between border-t border-platinum-200 pt-3 text-xs text-secondary-grey">
                  <span>
                    Showing {Math.min((studentPage - 1) * PAGE_SIZE + 1, filteredStudents.length)} to{' '}
                    {Math.min(studentPage * PAGE_SIZE, filteredStudents.length)} of {filteredStudents.length} students
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      disabled={studentPage === 1}
                      onClick={() => setStudentPage(p => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded bg-platinum-100 hover:bg-platinum-200 text-charcoal disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-bold text-charcoal">
                      Page {studentPage} of {totalStudentPages}
                    </span>
                    <button
                      disabled={studentPage === totalStudentPages}
                      onClick={() => setStudentPage(p => Math.min(totalStudentPages, p + 1))}
                      className="px-2.5 py-1 rounded bg-platinum-100 hover:bg-platinum-200 text-charcoal disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}



        {/* TAB: ALUMNI MENTORS DIRECTORY */}
        {(activeTab === 'mentors' || activeTab === 'users') && (
          <div className="space-y-6">
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
                <div>
                  <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                    <span>Alumni Mentors Directory</span>
                    <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-2 py-0.5 rounded-full">
                      {filteredMentors.length} of {mentors.length} Total
                    </span>
                  </h3>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Verified collegiate alumni mentors, professional roles, contact telephone, personal emails, and active mentee capacity.
                  </p>
                </div>
              </div>

              {/* Filters & Search Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
                <div className="relative">
                  <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={mentorSearch}
                    onChange={(e) => { setMentorSearch(e.target.value); setMentorPage(1); }}
                    placeholder="Search mentor, company, role, email..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <select
                    value={mentorDeptFilter}
                    onChange={(e) => { setMentorDeptFilter(e.target.value); setMentorPage(1); }}
                    className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                  >
                    <option value="all">All Departments</option>
                    {departmentsList.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <select
                    value={mentorApprovalFilter}
                    onChange={(e) => { setMentorApprovalFilter(e.target.value); setMentorPage(1); }}
                    className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                  >
                    <option value="all">All Approval Statuses</option>
                    <option value="approved">Approved & Active</option>
                    <option value="pending">Pending Admin Review</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>

              {/* Mentors Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                      <th className="p-3 font-bold">Full Name</th>
                      <th className="p-3 font-bold">College Email</th>
                      <th className="p-3 font-bold">Personal Email</th>
                      <th className="p-3 font-bold">Phone Number</th>
                      <th className="p-3 font-bold">Department & Grad Year</th>
                      <th className="p-3 font-bold">Current Company & Job Title</th>
                      <th className="p-3 font-bold">Registration Date</th>
                      <th className="p-3 font-bold">Approval & Active Mentees</th>
                      <th className="p-3 font-bold text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-platinum-200">
                    {paginatedMentors.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="p-6 text-center text-secondary-grey text-xs">
                          No mentor records match the active search and filters.
                        </td>
                      </tr>
                    ) : (
                      paginatedMentors.map((m) => (
                        <tr key={m.id} className="hover:bg-platinum-50">
                          <td className="p-3 font-semibold text-charcoal">
                            <div>{m.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}</div>
                            {m.alumni_id && (
                              <span className="text-[10px] text-mutedGrey font-mono">{m.alumni_id}</span>
                            )}
                          </td>
                          <td className="p-3 text-secondary-grey">{m.college_email || m.email}</td>
                          <td className="p-3 text-secondary-grey font-medium">
                            {m.personal_email ? (
                              <span className="text-charcoal">{m.personal_email}</span>
                            ) : (
                              <span className="text-mutedGrey italic">—</span>
                            )}
                          </td>
                          <td className="p-3 text-secondary-grey font-mono">
                            {m.phone || <span className="text-mutedGrey italic">—</span>}
                          </td>
                          <td className="p-3 text-secondary-grey">
                            <div>{m.department}</div>
                            <span className="text-[10px] text-mutedGrey">Batch '{String(m.graduation_year).slice(-2)}</span>
                          </td>
                          <td className="p-3 text-secondary-grey">
                            <div className="font-medium text-charcoal">{m.job_role}</div>
                            <span className="text-[11px] text-mocha-700">{m.company}</span>
                          </td>
                          <td className="p-3 text-secondary-grey whitespace-nowrap">
                            {new Date(m.registration_date || m.created_at).toLocaleDateString()}
                          </td>
                          <td className="p-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
                                  m.approval_status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : m.approval_status === 'rejected'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {m.approval_status}
                                </span>
                                {(m.user_status === 'suspended' || m.status === 'suspended') ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                                    Suspended
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                                    Active
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-charcoal font-semibold">
                                {m.active_mentees || 0} / {m.max_mentees || 3} Mentees
                              </div>
                              <div className="text-[10px] text-mutedGrey">
                                Available: {Math.max(0, (m.max_mentees || 3) - (m.active_mentees || 0))} slots
                                {(m.active_mentees || 0) > (m.max_mentees || 3) && (
                                  <span className="ml-1 text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded">
                                    Over Capacity
                                  </span>
                                )}
                                {(m.active_mentees || 0) === (m.max_mentees || 3) && (
                                  <span className="ml-1 text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                                    At Capacity
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-center space-x-1 whitespace-nowrap">
                            <button
                              onClick={() => setProfileModalData({ type: 'mentor', person: m })}
                              className="text-[11px] bg-lavender-200 hover:bg-lavender-300 text-mocha-900 font-semibold px-2 py-1 rounded transition shadow-2xs"
                            >
                              Profile
                            </button>
                            <button
                              onClick={() => handleOpenCapacityModal(m)}
                              className="text-[11px] bg-mocha-500 hover:bg-mocha-600 text-white font-semibold px-2 py-1 rounded transition shadow-2xs"
                              title="Edit Mentoring Capacity"
                            >
                              Edit Capacity
                            </button>
                            {(m.user_status === 'suspended' || m.status === 'suspended') ? (
                              <button
                                onClick={() => handleReactivateUser(m.id)}
                                className="text-[11px] bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold px-2 py-1 rounded transition"
                              >
                                Reactivate
                              </button>
                            ) : (
                              <button
                                onClick={() => handleOpenDeactivateModal(m, 'Alumni Mentor')}
                                className="text-[11px] bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold px-2 py-1 rounded transition"
                              >
                                Deactivate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mentor Pagination */}
              {totalMentorPages > 1 && (
                <div className="flex items-center justify-between border-t border-platinum-200 pt-3 text-xs text-secondary-grey">
                  <span>
                    Showing {Math.min((mentorPage - 1) * PAGE_SIZE + 1, filteredMentors.length)} to{' '}
                    {Math.min(mentorPage * PAGE_SIZE, filteredMentors.length)} of {filteredMentors.length} mentors
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      disabled={mentorPage === 1}
                      onClick={() => setMentorPage(p => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded bg-platinum-100 hover:bg-platinum-200 text-charcoal disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-bold text-charcoal">
                      Page {mentorPage} of {totalMentorPages}
                    </span>
                    <button
                      disabled={mentorPage === totalMentorPages}
                      onClick={() => setMentorPage(p => Math.min(totalMentorPages, p + 1))}
                      className="px-2.5 py-1 rounded bg-platinum-100 hover:bg-platinum-200 text-charcoal disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}



        {/* TAB 5: SESSIONS */}
        {activeTab === 'sessions' && (
          <div className="college-card p-6 border border-platinum-300 space-y-4">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <h2 className="text-lg font-bold text-charcoal">College-Wide Mentoring Sessions</h2>

            {/* Calendar Date Filter for Sessions */}
            <div className="flex flex-wrap items-center gap-3 bg-platinum-50 p-3 rounded-lg border border-platinum-200">
              <span className="text-xs font-bold text-charcoal flex items-center space-x-1">
                <Calendar className="w-3.5 h-3.5 text-mocha-600" />
                <span>Filter by Date Range:</span>
              </span>
              <div className="w-48">
                <CalendarDatePicker
                  placeholder="From Date"
                  value={sessionFilterFromDate}
                  onChange={setSessionFilterFromDate}
                />
              </div>
              <div className="w-48">
                <CalendarDatePicker
                  placeholder="To Date"
                  value={sessionFilterToDate}
                  onChange={setSessionFilterToDate}
                />
              </div>
              {(sessionFilterFromDate || sessionFilterToDate) && (
                <button
                  type="button"
                  onClick={() => { setSessionFilterFromDate(''); setSessionFilterToDate(''); }}
                  className="text-xs text-mocha-700 hover:text-mocha-900 underline font-semibold ml-1"
                >
                  Reset Date Filter
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                    <th className="p-3 font-bold">Date & Time</th>
                    <th className="p-3 font-bold">Student Mentee</th>
                    <th className="p-3 font-bold">Alumni Mentor</th>
                    <th className="p-3 font-bold">Topic</th>
                    <th className="p-3 font-bold">Mode</th>
                    <th className="p-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-platinum-200">
                  {sessions
                    .filter((s) => {
                      if (sessionFilterFromDate && s.session_date < sessionFilterFromDate) return false;
                      if (sessionFilterToDate && s.session_date > sessionFilterToDate) return false;
                      return true;
                    })
                    .map((s) => (
                    <tr key={s.id} className="hover:bg-platinum-50">
                      <td className="p-3 text-secondary-grey whitespace-nowrap">
                        {s.session_date}<br />
                        <span className="text-[10px] text-mutedGrey">{s.start_time}</span>
                      </td>
                      <td className="p-3 font-semibold text-charcoal">{s.student_name}</td>
                      <td className="p-3 font-semibold text-mocha-700">{s.mentor_name}</td>
                      <td className="p-3 font-medium text-charcoal">{s.session_topic}</td>
                      <td className="p-3 text-secondary-grey">{s.meeting_mode}</td>
                      <td className="p-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}



        {/* TAB 6: BROADCAST ANNOUNCEMENT */}
        {activeTab === 'announcements' && (
          <div className="college-card p-6 sm:p-8 border border-platinum-300 max-w-xl space-y-4">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <div className="flex items-center space-x-2">
              <Bell className="w-5 h-5 text-mocha-500" />
              <h2 className="text-lg font-bold text-charcoal">Publish Official College Announcement</h2>
            </div>

            <form onSubmit={handlePublishAnnouncement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Target Audience</label>
                <select
                  value={announcementForm.target_audience}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, target_audience: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                >
                  <option value="all">Broadcast to All (Students + Mentors)</option>
                  <option value="students">Students Only</option>
                  <option value="mentors">Alumni Mentors Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Announcement Heading *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mid-Term Mentoring Review & Scheduling"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Announcement Content *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Official notice details..."
                  value={announcementForm.content}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <button
                type="submit"
                className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-xs transition"
              >
                Broadcast Notice →
              </button>
            </form>
          </div>
        )}

        {/* TAB 7: AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="college-card p-6 border border-platinum-300 space-y-4">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
              <History className="w-5 h-5 text-mocha-500" />
              <span>Administrative Audit Log Trail</span>
            </h2>
            <p className="text-xs text-secondary-grey">
              Immutable record of all administrative approvals, user assignments, reassignments, and system updates.
            </p>

            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3 bg-platinum-100 rounded-lg border border-platinum-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-mocha-500 text-white mr-2">
                      {log.action_type}
                    </span>
                    <span className="font-medium text-charcoal">{log.description}</span>
                  </div>
                  <span className="text-[10px] text-mutedGrey shrink-0">{log.created_at}</span>
                </div>
              ))}
            </div>
          </div>
        )}



        {/* TAB 8: FACULTY MANAGEMENT */}
        {activeTab === 'faculty' && (
          <div className="space-y-4 college-card p-6">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
              <div>
                <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                  <GraduationCap className="w-5 h-5 text-mocha-500" />
                  <span>College Faculty Coordinators Directory</span>
                </h3>
                <p className="text-xs text-secondary-grey">
                  Manage faculty accounts, assign academic departments, and configure granular authorization permissions.
                </p>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNewPermissionError('');
                    setNewPermissionForm({ name: '', description: '', associated_action: 'none' });
                    setNewPermissionModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 bg-mocha-600 hover:bg-mocha-700 text-white rounded-lg text-xs font-bold transition shadow-xs flex items-center space-x-1.5"
                  title="Create new granular faculty permission"
                >
                  <Plus className="w-3.5 h-3.5 text-lavender-200" />
                  <span>+ New Permission</span>
                </button>
                <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1.5 rounded-lg border border-lavender-300">
                  {facultyList.length} Registered Faculty
                </span>
              </div>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
              <div className="relative">
                <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                  placeholder="Search faculty name, employee ID, email..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <select
                  value={facultyDeptFilter}
                  onChange={(e) => setFacultyDeptFilter(e.target.value)}
                  className="w-full text-xs p-1.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                >
                  <option value="all">All Departments</option>
                  {departmentsList.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Faculty Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                    <th className="p-3 font-bold whitespace-nowrap">Faculty ID</th>
                    <th className="p-3 font-bold">Faculty Name</th>
                    <th className="p-3 font-bold">Department</th>
                    <th className="p-3 font-bold">Email</th>
                    <th className="p-3 font-bold text-center whitespace-nowrap">Account Status</th>
                    <th className="p-3 font-bold text-center whitespace-nowrap">Assigned Permissions</th>
                    <th className="p-3 font-bold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-platinum-200">
                  {facultyList
                    .filter(f => {
                      const matchesSearch = !facultySearch ||
                        f.name.toLowerCase().includes(facultySearch.toLowerCase()) ||
                        (f.employee_id && f.employee_id.toLowerCase().includes(facultySearch.toLowerCase())) ||
                        (f.college_email && f.college_email.toLowerCase().includes(facultySearch.toLowerCase()));
                      const matchesDept = facultyDeptFilter === 'all' || f.department === facultyDeptFilter;
                      return matchesSearch && matchesDept;
                    })
                    .map(f => (
                      <tr key={f.id} className="hover:bg-platinum-50">
                        <td className="p-3 font-mono font-bold text-mocha-700 whitespace-nowrap">
                          <span className="bg-platinum-100 px-2 py-0.5 rounded border border-platinum-300">
                            {f.employee_id || 'PENDING'}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-charcoal">{f.name}</div>
                          <div className="text-[11px] text-secondary-grey">{f.designation}</div>
                        </td>
                        <td className="p-3 font-semibold text-charcoal whitespace-nowrap">
                          {f.department}
                        </td>
                        <td className="p-3 text-secondary-grey whitespace-nowrap">
                          <div className="font-mono text-[11px]">{f.college_email}</div>
                          {f.phone && <div className="text-[10px] text-mutedGrey">{f.phone}</div>}
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          <button
                            onClick={() => handleToggleFacultyStatus(f.id, f.user_status)}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition ${
                              f.user_status === 'active'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-red-100 text-red-800 hover:bg-red-200'
                            }`}
                            title="Click to toggle status"
                          >
                            {f.user_status?.toUpperCase() || 'ACTIVE'}
                          </button>
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-lavender-200 text-mocha-900 border border-lavender-300">
                            {f.permissions?.length || 0} of {systemPermissions.filter(p => p.is_active === 1).length || 10} Granted
                          </span>
                        </td>
                        <td className="p-3 text-center space-x-1 whitespace-nowrap">
                          <button
                            onClick={() => setFacultyPermissionsModal({ faculty: f, perms: f.permissions || [] })}
                            className="px-2.5 py-1 bg-mocha-500 hover:bg-mocha-600 text-white rounded text-[11px] font-semibold transition inline-flex items-center space-x-1"
                            title="Configure granular permissions"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Permissions</span>
                          </button>
                          <button
                            onClick={() => setFacultyDeptModal({ faculty: f, newDept: f.department })}
                            className="px-2 py-1 bg-platinum-200 hover:bg-platinum-300 text-charcoal rounded text-[11px] font-semibold transition"
                            title="Reassign academic department"
                          >
                            Reassign Dept
                          </button>
                          <button
                            onClick={() => setFacultyPasswordModal({ faculty: f, newPassword: 'Mentoring@2024' })}
                            className="px-2 py-1 bg-platinum-200 hover:bg-mocha-100 hover:text-mocha-800 text-charcoal rounded text-[11px] font-semibold transition"
                            title="Set or reset account password"
                          >
                            Reset Password
                          </button>
                          {(f.user_status === 'suspended' || f.status === 'suspended') ? (
                            <button
                              onClick={() => handleReactivateUser(f.id)}
                              className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded text-[11px] font-semibold transition"
                              title="Reactivate Faculty Account"
                            >
                              Reactivate
                            </button>
                          ) : (
                            <button
                              onClick={() => handleOpenDeactivateModal(f, 'Faculty Coordinator')}
                              className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded text-[11px] font-semibold transition"
                              title="Safe Account Deactivation"
                            >
                              Deactivate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}



        {/* TAB 9: REPORTS & ANALYTICS (EXACTLY TWO PRIMARY REPORT OPTIONS) */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            
            {/* Report Mode Selector: Exactly Two Primary Options */}
            <div className="college-card p-5 border border-platinum-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-base text-charcoal">
                    Institutional Reports & Analytics Console
                  </h3>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Official reporting suite based strictly on live collegiate database records. Select one of two primary report options:
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setReportMode('overall')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm ${
                      reportMode === 'overall'
                        ? 'bg-mocha-500 text-white'
                        : 'bg-platinum-100 text-secondary-grey hover:bg-platinum-200 hover:text-charcoal'
                    }`}
                  >
                    1. Overall Reports (Institution-Wide)
                  </button>

                  <button
                    onClick={() => setReportMode('department')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm ${
                      reportMode === 'department'
                        ? 'bg-mocha-500 text-white'
                        : 'bg-platinum-100 text-secondary-grey hover:bg-platinum-200 hover:text-charcoal'
                    }`}
                  >
                    2. Department-wise Reports
                  </button>
                </div>
              </div>

              {/* Department Dropdown (shown only when Department-wise is selected) */}
              {reportMode === 'department' && (
                <div className="mt-4 pt-4 border-t border-platinum-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-charcoal">Select Academic Department:</span>
                    <select
                      value={selectedReportDept}
                      onChange={(e) => {
                        setSelectedReportDept(e.target.value);
                        fetchDeptReport(e.target.value);
                      }}
                      className="text-xs p-2 bg-white rounded-lg border border-platinum-300 font-semibold text-charcoal focus:outline-none focus:border-mocha-500"
                    >
                      {departmentsList.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>

                  <span className="text-[11px] text-secondary-grey italic">
                    Query filters the underlying SQLite database directly for {selectedReportDept}.
                  </span>
                </div>
              )}
            </div>

            {/* Export & Preview Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-platinum-100 p-4 rounded-xl border border-platinum-300">
              <div className="flex items-center space-x-2 text-xs font-semibold text-charcoal">
                <FileText className="w-4 h-4 text-mocha-500" />
                <span>Active Scope: <strong>{reportMode === 'overall' ? 'Overall Institution Report' : `Department Report (${selectedReportDept})`}</strong></span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReportPreviewOpen(true)}
                  className="px-3.5 py-1.5 bg-white border border-platinum-300 hover:bg-platinum-50 text-charcoal text-xs font-bold rounded-lg shadow-sm flex items-center space-x-1.5 transition"
                >
                  <Eye className="w-3.5 h-3.5 text-mocha-500" />
                  <span>Preview Report</span>
                </button>

                <button
                  onClick={() => handleExportAdminReport('pdf')}
                  className="px-3.5 py-1.5 bg-mocha-500 hover:bg-mocha-600 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>

                <button
                  onClick={() => handleExportAdminReport('excel')}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Excel (.xlsx)</span>
                </button>

                <button
                  onClick={() => handleExportAdminReport('csv')}
                  className="px-3.5 py-1.5 bg-charcoal hover:bg-black text-white text-xs font-bold rounded-lg shadow transition flex items-center space-x-1.5"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {/* PRIMARY OPTION 1 CONTENT: OVERALL REPORTS */}
            {reportMode === 'overall' && overallReportData && (
              <div className="space-y-6">
                
                {/* Institution Overview KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
                  <div className="college-card p-3.5 border-l-4 border-l-mocha-500">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Total Students</span>
                    <span className="text-xl font-bold text-charcoal mt-1 block">{overallReportData.institutionOverview.totalStudents}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-mocha-500">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Alumni Mentors</span>
                    <span className="text-xl font-bold text-charcoal mt-1 block">{overallReportData.institutionOverview.totalMentors}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-mocha-500">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Faculty Coordinators</span>
                    <span className="text-xl font-bold text-charcoal mt-1 block">{overallReportData.institutionOverview.totalFaculty}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-emerald-600">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Active Matches</span>
                    <span className="text-xl font-bold text-emerald-700 mt-1 block">{overallReportData.mentoringStatistics.studentsWithMentor}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-amber-500">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Awaiting Mentor</span>
                    <span className="text-xl font-bold text-amber-700 mt-1 block">{overallReportData.mentoringStatistics.studentsAwaitingMentor}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-lavender-400">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Available Capacity</span>
                    <span className="text-xl font-bold text-mocha-800 mt-1 block">{overallReportData.mentoringStatistics.availableMentorCapacity}</span>
                  </div>
                </div>

                {/* Institution Visual SVG Charts */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Department Comparison Chart */}
                  <div className="college-card p-5 space-y-4">
                    <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">
                      Department Student & Mentoring Distribution
                    </h4>
                    <div className="space-y-3 pt-2">
                      {overallReportData.departmentComparison.map(d => {
                        const maxVal = Math.max(...overallReportData.departmentComparison.map(x => x.studentCount || 1), 5);
                        const pct = Math.round((d.studentCount / maxVal) * 100);
                        return (
                          <div key={d.department} className="space-y-1 text-xs">
                            <div className="flex justify-between items-center text-[11px]">
                              <span className="font-semibold text-charcoal truncate max-w-[220px]">{d.department}</span>
                              <span className="text-secondary-grey font-mono">
                                {d.studentCount} Students • {d.assignedMentorships} Matched
                              </span>
                            </div>
                            <div className="w-full bg-platinum-200 h-2.5 rounded-full overflow-hidden flex">
                              <div
                                className="bg-mocha-500 h-full"
                                style={{ width: `${Math.round((d.assignedMentorships / maxVal) * 100)}%` }}
                                title={`${d.assignedMentorships} Matched`}
                              />
                              <div
                                className="bg-lavender-300 h-full"
                                style={{ width: `${Math.max(0, pct - Math.round((d.assignedMentorships / maxVal) * 100))}%` }}
                                title={`${d.unassignedStudents} Awaiting`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mentoring Capacity & Request Breakdown */}
                  <div className="college-card p-5 space-y-4">
                    <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">
                      Institutional Mentoring Capacity & Requests
                    </h4>
                    
                    <div className="grid grid-cols-2 gap-3 text-center pt-2">
                      <div className="p-3 bg-platinum-100 rounded-xl">
                        <span className="text-[10px] text-secondary-grey uppercase font-bold block">Total Capacity</span>
                        <span className="text-xl font-bold text-charcoal">{overallReportData.mentoringStatistics.totalMentorCapacity}</span>
                        <span className="text-[10px] text-secondary-grey">Cumulative Slots</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-xl">
                        <span className="text-[10px] text-secondary-grey uppercase font-bold block">Available Slots</span>
                        <span className="text-xl font-bold text-emerald-700">{overallReportData.mentoringStatistics.availableMentorCapacity}</span>
                        <span className="text-[10px] text-secondary-grey">Ready to Match</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-xl">
                        <span className="text-[10px] text-secondary-grey uppercase font-bold block">Pending Requests</span>
                        <span className="text-xl font-bold text-amber-700">{overallReportData.mentoringStatistics.pendingRequests}</span>
                        <span className="text-[10px] text-secondary-grey">Awaiting Mentor Response</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-xl">
                        <span className="text-[10px] text-secondary-grey uppercase font-bold block">Accepted Requests</span>
                        <span className="text-xl font-bold text-emerald-700">{overallReportData.mentoringStatistics.acceptedRequests}</span>
                        <span className="text-[10px] text-secondary-grey">Successfully Assigned</span>
                      </div>
                    </div>

                    <div className="p-3 bg-lavender-50 rounded-xl border border-lavender-200 text-xs text-mocha-900 space-y-1">
                      <div className="font-bold">Capacity Configuration Notice:</div>
                      <p className="text-[11px] text-secondary-grey leading-relaxed">
                        Default mentor capacity is currently configured to {capacitySetting} mentees per mentor. Manage this limit under the <strong>Settings & Capacity</strong> tab.
                      </p>
                    </div>
                  </div>

                </div>

                {/* Department Comparison Table */}
                <div className="college-card p-6 space-y-4">
                  <h4 className="font-bold text-sm text-charcoal">
                    Institutional Department Comparison Roster
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-3 font-bold">Academic Department</th>
                          <th className="p-3 font-bold text-center">Students</th>
                          <th className="p-3 font-bold text-center">Mentors</th>
                          <th className="p-3 font-bold text-center">Faculty</th>
                          <th className="p-3 font-bold text-center">Active Matches</th>
                          <th className="p-3 font-bold text-center">Awaiting Match</th>
                          <th className="p-3 font-bold text-center">Pending Approvals</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {overallReportData.departmentComparison.map(d => (
                          <tr key={d.department} className="hover:bg-platinum-50">
                            <td className="p-3 font-semibold text-charcoal">{d.department}</td>
                            <td className="p-3 text-center">{d.studentCount}</td>
                            <td className="p-3 text-center">{d.mentorCount}</td>
                            <td className="p-3 text-center">{d.facultyCount}</td>
                            <td className="p-3 text-center font-bold text-emerald-700">{d.assignedMentorships}</td>
                            <td className="p-3 text-center text-amber-700 font-semibold">{d.unassignedStudents}</td>
                            <td className="p-3 text-center font-semibold text-mocha-800">{d.pendingApprovals}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* PRIMARY OPTION 2 CONTENT: DEPARTMENT-WISE REPORTS */}
            {reportMode === 'department' && deptReportData && (
              <div className="space-y-6">
                
                {/* Department Overview KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="college-card p-3.5 border-l-4 border-l-mocha-500">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Department Students</span>
                    <span className="text-xl font-bold text-charcoal mt-1 block">{deptReportData.summary.totalStudents}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-mocha-500">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Alumni Mentors</span>
                    <span className="text-xl font-bold text-charcoal mt-1 block">{deptReportData.summary.totalMentors}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-emerald-600">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Active Matches</span>
                    <span className="text-xl font-bold text-emerald-700 mt-1 block">{deptReportData.summary.studentsWithMentor}</span>
                  </div>

                  <div className="college-card p-3.5 border-l-4 border-l-emerald-600">
                    <span className="text-[10px] font-bold text-secondary-grey uppercase block">Remaining Capacity</span>
                    <span className="text-xl font-bold text-emerald-700 mt-1 block">{deptReportData.summary.remainingCapacity} Slots</span>
                  </div>
                </div>

                {/* Department Students Roster */}
                <div className="college-card p-6 space-y-4">
                  <h4 className="font-bold text-sm text-charcoal">
                    Enrolled Students in {selectedReportDept} ({deptReportData.students?.length || 0})
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-3 font-bold">Roll No</th>
                          <th className="p-3 font-bold">Student Name</th>
                          <th className="p-3 font-bold">Academic Year</th>
                          <th className="p-3 font-bold">College Email</th>
                          <th className="p-3 font-bold">Phone Number</th>
                          <th className="p-3 font-bold">Assigned Mentor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {(!deptReportData.students || deptReportData.students.length === 0) ? (
                          <tr>
                            <td colSpan="6" className="p-4 text-center text-secondary-grey">
                              No students registered in this department.
                            </td>
                          </tr>
                        ) : (
                          deptReportData.students.map(s => (
                            <tr key={s.id} className="hover:bg-platinum-50">
                              <td className="p-3 font-mono">{s.roll_number || '-'}</td>
                              <td className="p-3 font-semibold text-charcoal">{s.name}</td>
                              <td className="p-3 text-secondary-grey">{s.academic_year}</td>
                              <td className="p-3 text-secondary-grey">{s.college_email}</td>
                              <td className="p-3 text-secondary-grey">{s.phone || '-'}</td>
                              <td className="p-3 font-medium text-charcoal">
                                {s.assigned_mentor_name ? (
                                  <span>{s.assigned_mentor_name} ({s.assigned_mentor_company || ''})</span>
                                ) : (
                                  <span className="text-amber-700 font-semibold italic">Awaiting Match</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Department Mentors Roster */}
                <div className="college-card p-6 space-y-4">
                  <h4 className="font-bold text-sm text-charcoal">
                    Alumni Mentors in {selectedReportDept} ({deptReportData.mentors?.length || 0})
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-3 font-bold">Alumni ID</th>
                          <th className="p-3 font-bold">Mentor Name</th>
                          <th className="p-3 font-bold">Company & Job Role</th>
                          <th className="p-3 font-bold">Grad Year</th>
                          <th className="p-3 font-bold">Active Mentees / Limit</th>
                          <th className="p-3 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {(!deptReportData.mentors || deptReportData.mentors.length === 0) ? (
                          <tr>
                            <td colSpan="6" className="p-4 text-center text-secondary-grey">
                              No alumni mentors registered for this department.
                            </td>
                          </tr>
                        ) : (
                          deptReportData.mentors.map(m => (
                            <tr key={m.id} className="hover:bg-platinum-50">
                              <td className="p-3 font-mono">{m.alumni_id || '-'}</td>
                              <td className="p-3 font-semibold text-charcoal">{m.name}</td>
                              <td className="p-3">
                                <div className="font-medium text-charcoal">{m.job_role}</div>
                                <div className="text-[10px] text-secondary-grey">{m.company}</div>
                              </td>
                              <td className="p-3 text-secondary-grey">{m.graduation_year}</td>
                              <td className="p-3 font-bold text-emerald-700">
                                {m.active_mentees || 0} / {m.max_mentees || 3}
                              </td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  m.approval_status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {m.approval_status.toUpperCase()}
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

            {/* SEPARATE DIRECTORY DOWNLOAD TOOLS (STUDENT DIRECTORY & ALUMNI DIRECTORY) */}
            <div className="college-card p-6 border border-platinum-300 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-platinum-200 gap-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <Download className="w-5 h-5 text-mocha-500" />
                    <h3 className="font-bold text-base text-charcoal">
                      Institutional Directory Downloads & Roster Exports
                    </h3>
                  </div>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Dedicated, independent roster export tools with multi-criteria filtering, live record preview, and formal downloads in PDF, Excel (.xlsx), and CSV.
                  </p>
                </div>

                {/* Directory Selector Switch */}
                <div className="flex items-center bg-platinum-100 p-1 rounded-xl border border-platinum-200 self-start md:self-auto">
                  <button
                    onClick={() => setActiveDirectoryTool('students')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-2 ${
                      activeDirectoryTool === 'students'
                        ? 'bg-mocha-500 text-white shadow-xs'
                        : 'text-secondary-grey hover:text-charcoal'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Student Directory Export Tool</span>
                  </button>

                  <button
                    onClick={() => setActiveDirectoryTool('mentors')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-2 ${
                      activeDirectoryTool === 'mentors'
                        ? 'bg-mocha-500 text-white shadow-xs'
                        : 'text-secondary-grey hover:text-charcoal'
                    }`}
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>Alumni Directory Export Tool</span>
                  </button>
                </div>
              </div>

              {/* TOOL 1: STUDENT DIRECTORY EXPORT TOOL */}
              {activeDirectoryTool === 'students' && (
                <div className="space-y-4">
                  {/* Filters Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-platinum-50 rounded-xl border border-platinum-200">
                    <div>
                      <label className="block text-[11px] font-bold text-secondary-grey uppercase mb-1">
                        Filter by Department
                      </label>
                      <select
                        value={studentDirDeptFilter}
                        onChange={(e) => setStudentDirDeptFilter(e.target.value)}
                        className="w-full text-xs p-2 bg-white rounded-lg border border-platinum-300 font-medium text-charcoal focus:outline-none focus:border-mocha-500"
                      >
                        <option value="all">All Academic Departments</option>
                        {departmentsList.map(dept => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary-grey uppercase mb-1">
                        Mentorship Match Status
                      </label>
                      <select
                        value={studentDirStatusFilter}
                        onChange={(e) => setStudentDirStatusFilter(e.target.value)}
                        className="w-full text-xs p-2 bg-white rounded-lg border border-platinum-300 font-medium text-charcoal focus:outline-none focus:border-mocha-500"
                      >
                        <option value="all">All Mentorship Statuses</option>
                        <option value="assigned">Assigned / Matched</option>
                        <option value="unassigned">Awaiting Mentor (Unassigned)</option>
                        <option value="requested">Pending Request</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary-grey uppercase mb-1">
                        Search Directory
                      </label>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-secondary-grey" />
                        <input
                          type="text"
                          placeholder="Search name, roll no, email..."
                          value={studentDirSearch}
                          onChange={(e) => setStudentDirSearch(e.target.value)}
                          className="w-full text-xs pl-8 pr-3 py-2 bg-white rounded-lg border border-platinum-300 text-charcoal focus:outline-none focus:border-mocha-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions & Export Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
                    <div className="flex items-center space-x-2 text-xs">
                      <span className="font-bold text-charcoal">Matching Students:</span>
                      <span className="px-2.5 py-0.5 bg-mocha-100 text-mocha-900 rounded-full font-bold text-xs border border-mocha-200">
                        {studentDirTotal} enrolled
                      </span>
                      {studentDirLoading && <span className="text-[11px] text-secondary-grey italic">Refreshing...</span>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setStudentDirPreviewModal(true)}
                        className="px-3 py-1.5 bg-white border border-platinum-300 hover:bg-platinum-50 text-charcoal text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-mocha-500" />
                        <span>Preview Full Directory</span>
                      </button>

                      <button
                        onClick={() => handleExportStudentDirectory('pdf')}
                        disabled={exportLoading}
                        className="px-3 py-1.5 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>

                      <button
                        onClick={() => handleExportStudentDirectory('excel')}
                        disabled={exportLoading}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Download Excel (.xlsx)</span>
                      </button>

                      <button
                        onClick={() => handleExportStudentDirectory('csv')}
                        disabled={exportLoading}
                        className="px-3 py-1.5 bg-charcoal hover:bg-black disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <FileCode className="w-3.5 h-3.5" />
                        <span>Download CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Table Preview */}
                  <div className="overflow-x-auto rounded-xl border border-platinum-300 bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-3 font-bold">Student ID</th>
                          <th className="p-3 font-bold">Student Name</th>
                          <th className="p-3 font-bold">Department</th>
                          <th className="p-3 font-bold">Year</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {studentDirList.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="p-6 text-center text-secondary-grey">
                              {studentDirLoading ? 'Loading student directory...' : 'No students found matching the selected criteria.'}
                            </td>
                          </tr>
                        ) : (
                          studentDirList.slice(0, 8).map(s => (
                            <tr key={s.id} className="hover:bg-platinum-50 transition">
                              <td className="p-3 font-mono text-mutedGrey">{s.student_id || s.roll_number || s.id || '-'}</td>
                              <td className="p-3 font-semibold text-charcoal">{s.name}</td>
                              <td className="p-3 text-secondary-grey">{s.department || '-'}</td>
                              <td className="p-3 text-secondary-grey">{s.academic_year || '-'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {studentDirTotal > 8 && (
                    <p className="text-[11px] text-secondary-grey italic text-right">
                      Showing first 8 of {studentDirTotal} preview records. Use Preview or Download for full directory.
                    </p>
                  )}
                </div>
              )}

              {/* TOOL 2: ALUMNI DIRECTORY EXPORT TOOL */}
              {activeDirectoryTool === 'mentors' && (
                <div className="space-y-4">
                  {/* Filters Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-platinum-50 rounded-xl border border-platinum-200">
                    <div>
                      <label className="block text-[11px] font-bold text-secondary-grey uppercase mb-1">
                        Filter by Department
                      </label>
                      <select
                        value={alumniDirDeptFilter}
                        onChange={(e) => setAlumniDirDeptFilter(e.target.value)}
                        className="w-full text-xs p-2 bg-white rounded-lg border border-platinum-300 font-medium text-charcoal focus:outline-none focus:border-mocha-500"
                      >
                        <option value="all">All Academic Departments</option>
                        {departmentsList.map(dept => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary-grey uppercase mb-1">
                        Verification / Approval Status
                      </label>
                      <select
                        value={alumniDirApprovalFilter}
                        onChange={(e) => setAlumniDirApprovalFilter(e.target.value)}
                        className="w-full text-xs p-2 bg-white rounded-lg border border-platinum-300 font-medium text-charcoal focus:outline-none focus:border-mocha-500"
                      >
                        <option value="all">All Approval Statuses</option>
                        <option value="approved">Approved Mentors</option>
                        <option value="pending">Pending Approval</option>
                        <option value="rejected">Rejected / Inactive</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-secondary-grey uppercase mb-1">
                        Search Directory
                      </label>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-secondary-grey" />
                        <input
                          type="text"
                          placeholder="Search mentor, alumni ID, company..."
                          value={alumniDirSearch}
                          onChange={(e) => setAlumniDirSearch(e.target.value)}
                          className="w-full text-xs pl-8 pr-3 py-2 bg-white rounded-lg border border-platinum-300 text-charcoal focus:outline-none focus:border-mocha-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions & Export Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-platinum-100 p-3.5 rounded-xl border border-platinum-200">
                    <div className="flex items-center space-x-2 text-xs">
                      <span className="font-bold text-charcoal">Matching Alumni:</span>
                      <span className="px-2.5 py-0.5 bg-mocha-100 text-mocha-900 rounded-full font-bold text-xs border border-mocha-200">
                        {alumniDirTotal} registered
                      </span>
                      {alumniDirLoading && <span className="text-[11px] text-secondary-grey italic">Refreshing...</span>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setAlumniDirPreviewModal(true)}
                        className="px-3 py-1.5 bg-white border border-platinum-300 hover:bg-platinum-50 text-charcoal text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-mocha-500" />
                        <span>Preview Full Directory</span>
                      </button>

                      <button
                        onClick={() => handleExportAlumniDirectory('pdf')}
                        disabled={exportLoading}
                        className="px-3 py-1.5 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>

                      <button
                        onClick={() => handleExportAlumniDirectory('excel')}
                        disabled={exportLoading}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Download Excel (.xlsx)</span>
                      </button>

                      <button
                        onClick={() => handleExportAlumniDirectory('csv')}
                        disabled={exportLoading}
                        className="px-3 py-1.5 bg-charcoal hover:bg-black disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1.5 transition"
                      >
                        <FileCode className="w-3.5 h-3.5" />
                        <span>Download CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Table Preview */}
                  <div className="overflow-x-auto rounded-xl border border-platinum-300 bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-3 font-bold">Alumni ID</th>
                          <th className="p-3 font-bold">Mentor Name</th>
                          <th className="p-3 font-bold">Department</th>
                          <th className="p-3 font-bold">Batch / Exp</th>
                          <th className="p-3 font-bold">Capacity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {alumniDirList.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="p-6 text-center text-secondary-grey">
                              {alumniDirLoading ? 'Loading alumni directory...' : 'No alumni mentors found matching the selected criteria.'}
                            </td>
                          </tr>
                        ) : (
                          alumniDirList.slice(0, 8).map(m => (
                            <tr key={m.id} className="hover:bg-platinum-50 transition">
                              <td className="p-3 font-mono text-mutedGrey">{m.alumni_id || m.id || '-'}</td>
                              <td className="p-3 font-semibold text-charcoal">{m.name}</td>
                              <td className="p-3 text-secondary-grey">{m.department || '-'}</td>
                              <td className="p-3 text-secondary-grey">
                                {m.batch_exp || (m.graduation_year ? `${m.graduation_year} / ${m.years_of_experience ? m.years_of_experience + ' yrs' : 'N/A'}` : 'N/A')}
                              </td>
                              <td className="p-3 font-bold text-emerald-700">
                                {m.capacity || `${m.active_mentees || 0} / ${m.max_capacity || m.max_mentees || 3}`}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {alumniDirTotal > 8 && (
                    <p className="text-[11px] text-secondary-grey italic text-right">
                      Showing first 8 of {alumniDirTotal} preview records. Use Preview or Download for full directory.
                    </p>
                  )}
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 9: SETTINGS & GOVERNANCE HUB */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            
            {/* Governance & Configuration Hub Navigation */}
            <div className="college-card p-5 border border-platinum-300 bg-white shadow-xs space-y-3">
              <div className="border-b border-platinum-200 pb-2.5">
                <h3 className="font-bold text-sm text-charcoal flex items-center space-x-2">
                  <Settings className="w-4 h-4 text-mocha-600" />
                  <span>Institutional Administration & Governance Hub</span>
                </h3>
                <p className="text-xs text-secondary-grey">
                  Access system policies, academic departments, faculty coordinator directory, mentorship reviews, and audit logs.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <button
                  onClick={() => setActiveTab('departments')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs"
                >
                  <Building2 className="w-4 h-4 text-mocha-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">Departments</span>
                  <span className="text-[10px] text-mutedGrey">{departmentsData.length} Branch Programs</span>
                </button>

                <button
                  onClick={() => setActiveTab('faculty')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs"
                >
                  <GraduationCap className="w-4 h-4 text-mocha-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">Faculty Coordinators</span>
                  <span className="text-[10px] text-mutedGrey">{facultyList.length} Faculty Staff</span>
                </button>

                <button
                  onClick={() => { setActiveTab('mentor_feedback'); markSectionSeen('feedback'); }}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs relative"
                >
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400 mb-1 group-hover:scale-110 transition" />
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-charcoal block">Mentorship Feedback</span>
                    {notificationCounts.feedback > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 bg-amber-400 text-amber-950 font-bold rounded-full">
                        {notificationCounts.feedback} New
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-mutedGrey">{mentorFeedbackList.length} Student Reviews</span>
                </button>

                <button
                  onClick={() => setActiveTab('sessions')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs"
                >
                  <Calendar className="w-4 h-4 text-mocha-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">College Sessions</span>
                  <span className="text-[10px] text-mutedGrey">{sessions.length} Scheduled Events</span>
                </button>

                <button
                  onClick={() => setActiveTab('announcements')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs"
                >
                  <Bell className="w-4 h-4 text-mocha-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">Broadcast Notices</span>
                  <span className="text-[10px] text-mutedGrey">Direct Alerts</span>
                </button>

                <button
                  onClick={() => setActiveTab('audit')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs"
                >
                  <History className="w-4 h-4 text-mocha-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">System Audit Trail</span>
                  <span className="text-[10px] text-mutedGrey">{auditLogs.length} Immutable Logs</span>
                </button>

                <button
                  onClick={() => setActiveTab('error_reports')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">Data Errors</span>
                  <span className="text-[10px] text-mutedGrey">{errorReports.filter(e => e.status === 'pending').length} Unresolved Issues</span>
                </button>

                <button
                  onClick={() => setActiveTab('email_notifications')}
                  className="p-3 bg-platinum-50 hover:bg-lavender-50 hover:border-mocha-300 border border-platinum-200 rounded-xl text-left transition group shadow-2xs relative"
                >
                  <Mail className="w-4 h-4 text-mocha-600 mb-1 group-hover:scale-110 transition" />
                  <span className="font-bold text-xs text-charcoal block">Email Notifications</span>
                  <span className="text-[10px] text-mutedGrey">
                    {emailNotifMetrics.failed > 0 ? (
                      <span className="text-red-600 font-bold">{emailNotifMetrics.failed} Failed • Review</span>
                    ) : (
                      `${emailNotifMetrics.total || 0} Delivery Records`
                    )}
                  </span>
                </button>

                <div className="p-3 bg-mocha-50 border border-mocha-200 rounded-xl text-left shadow-2xs flex flex-col justify-between">
                  <div>
                    <Shield className="w-4 h-4 text-mocha-600 mb-1" />
                    <span className="font-bold text-xs text-mocha-900 block">System Settings</span>
                    <span className="text-[10px] text-mocha-700">Capacity & Domain Policy</span>
                  </div>
                  <span className="text-[10px] bg-mocha-600 text-white px-2 py-0.5 rounded font-bold self-start mt-1">Active</span>
                </div>
              </div>
            </div>
            
            {/* Admin Profile & Avatar Management */}
            <div className="college-card p-6 space-y-4">
              <h3 className="font-bold text-base text-charcoal border-b border-platinum-200 pb-3">
                Administrator Profile & Photo
              </h3>
              <div className="p-4 bg-platinum-100 rounded-xl border border-platinum-200">
                <AvatarUpload
                  currentAvatar={user?.avatar}
                  name={user?.name}
                  size="lg"
                  onUploaded={() => fetchAdminData()}
                />
              </div>
            </div>

            {/* Configurable Mentor Capacity Section */}
            <div className="college-card p-6 space-y-5">
              <div className="border-b border-platinum-200 pb-3">
                <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                  <Sliders className="w-5 h-5 text-mocha-500" />
                  <span>Admin-Configurable Mentor Capacity</span>
                </h3>
                <p className="text-xs text-secondary-grey mt-0.5">
                  Configure the maximum active students a mentor can guide concurrently. Default is 3 mentees per mentor.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="space-y-4 bg-platinum-50 p-4 rounded-xl border border-platinum-200 text-xs">
                  <div>
                    <label className="block font-bold text-charcoal mb-1">
                      Max Mentees Per Mentor (Positive Integer)
                    </label>
                    <div className="flex items-center space-x-3">
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={inputCapacity}
                        onChange={(e) => setInputCapacity(parseInt(e.target.value, 10) || 1)}
                        className="w-24 p-2 bg-white rounded-lg border border-platinum-300 font-bold text-charcoal text-base text-center focus:outline-none focus:border-mocha-500"
                      />
                      <span className="text-secondary-grey">Current Saved Limit: <strong>{capacitySetting} mentees</strong></span>
                    </div>
                  </div>

                  <p className="text-[11px] text-secondary-grey leading-relaxed">
                    This capacity is enforced across all student matching workflows, including student request matches, mentor responses, and admin algorithm assignments.
                  </p>

                  <button
                    onClick={() => handleSaveCapacity(inputCapacity, false)}
                    disabled={settingsSaving || inputCapacity === capacitySetting}
                    className="px-4 py-2 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-40 text-white font-bold rounded-lg transition text-xs shadow-sm flex items-center space-x-1.5"
                  >
                    <span>Save New Capacity Limit</span>
                  </button>
                </div>

                {/* Live Impact Preview */}
                <div className="bg-platinum-100 p-4 rounded-xl border border-platinum-200 text-xs space-y-3">
                  <span className="font-bold text-charcoal block uppercase text-[10px] tracking-wider">
                    Live Impact Analysis
                  </span>

                  {(() => {
                    const affected = mentors.filter(m => (m.active_mentees || 0) > inputCapacity);
                    if (affected.length === 0) {
                      return (
                        <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg border border-emerald-200 text-[11px] space-y-1">
                          <div className="font-bold flex items-center space-x-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Safe Capacity Setting</span>
                          </div>
                          <p>No active mentors currently exceed {inputCapacity} assigned student(s). All existing relationships satisfy this capacity.</p>
                        </div>
                      );
                    }
                    return (
                      <div className="p-3 bg-amber-50 text-amber-900 rounded-lg border border-amber-300 text-[11px] space-y-2">
                        <div className="font-bold flex items-center space-x-1 text-amber-900">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          <span>Reduction Impact Warning ({affected.length} Mentors Affected)</span>
                        </div>
                        <p className="leading-relaxed">
                          Reducing capacity to {inputCapacity} will leave {affected.length} mentor(s) temporarily over capacity.
                          <strong>Existing student assignments will NOT be deleted or removed.</strong> These mentors will simply be blocked from receiving new assignments until their load falls below {inputCapacity}.
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5 text-[10px]">
                          {affected.map(m => (
                            <li key={m.id}>
                              <strong>{m.name}</strong> ({m.company}) — Currently has {m.active_mentees} mentees (+{m.active_mentees - inputCapacity} over limit)
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Institutional College Domains Setting */}
            <div className="college-card p-6 space-y-4">
              <div className="border-b border-platinum-200 pb-3">
                <h3 className="font-bold text-base text-charcoal">
                  Official College Email Domains Configuration
                </h3>
                <p className="text-xs text-secondary-grey mt-0.5">
                  Configure allowed domains for student collegiate registration. Unauthorized personal domains are blocked.
                </p>
              </div>

              <div className="space-y-3 max-w-lg text-xs">
                <div>
                  <label className="block font-bold text-charcoal mb-1">
                    Allowed Domains (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={collegeDomainsSetting}
                    onChange={(e) => setCollegeDomainsSetting(e.target.value)}
                    placeholder="e.g. gprec.ac.in, college.edu"
                    className="w-full p-2 bg-white rounded-lg border border-platinum-300 font-mono text-charcoal text-xs focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <button
                  onClick={() => handleSaveSettings(collegeDomainsSetting)}
                  className="px-4 py-2 bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-lg transition text-xs shadow-sm"
                >
                  Save Domain Policy
                </button>
              </div>
            </div>

          </div>
        )}

        {/* TAB 11: DATA ERROR REPORTS */}
        {activeTab === 'error_reports' && (
          <div className="college-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
              <div>
                <h3 className="font-bold text-base text-charcoal flex items-center space-x-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <span>Reported Data Discrepancies & Quality Oversight</span>
                </h3>
                <p className="text-xs text-secondary-grey">
                  Record discrepancies reported by faculty departmental coordinators requiring administrative verification.
                </p>
              </div>
              <span className="text-xs bg-lavender-200 text-mocha-900 font-bold px-3 py-1 rounded-full">
                {errorReports.length} Reports Logged
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                    <th className="p-3 font-bold">Reported Date</th>
                    <th className="p-3 font-bold">Department</th>
                    <th className="p-3 font-bold">Type</th>
                    <th className="p-3 font-bold">Issue Category</th>
                    <th className="p-3 font-bold">Description</th>
                    <th className="p-3 font-bold">Reporter</th>
                    <th className="p-3 font-bold">Status</th>
                    <th className="p-3 font-bold text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-platinum-200">
                  {errorReports.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="p-6 text-center text-secondary-grey">
                        No data discrepancies currently logged. All records verified.
                      </td>
                    </tr>
                  ) : (
                    errorReports.map(err => (
                      <tr key={err.id} className="hover:bg-platinum-50">
                        <td className="p-3 text-secondary-grey whitespace-nowrap">
                          {new Date(err.created_at).toLocaleDateString()}
                        </td>
                        <td className="p-3 font-semibold text-charcoal">{err.department}</td>
                        <td className="p-3 capitalize">{err.record_type}</td>
                        <td className="p-3 font-bold text-charcoal">{err.issue_category}</td>
                        <td className="p-3 text-secondary-grey max-w-xs">{err.description}</td>
                        <td className="p-3 text-secondary-grey">{err.reporter_name || 'Faculty Member'}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            err.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' :
                            err.status === 'investigating' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {err.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => setResolveErrorModal({ report: err, status: 'resolved', notes: '' })}
                            className="px-2.5 py-1 bg-mocha-500 hover:bg-mocha-600 text-white rounded text-[11px] font-semibold transition"
                          >
                            Resolve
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

        {/* TAB: CENTRALIZED DEPARTMENT MANAGEMENT (Feature 2) */}
        {activeTab === 'departments' && (
          <div className="college-card p-6 border border-platinum-300 space-y-4">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
                  <Building2 className="w-5 h-5 text-mocha-600" />
                  <span>Centralized Academic Departments</span>
                </h2>
                <p className="text-xs text-secondary-grey">
                  Single source of truth for all college branches, dynamic registration dropdowns, and cohort reporting.
                </p>
              </div>
              <button
                onClick={() => setAddDeptModalOpen(true)}
                className="bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-sm transition flex items-center space-x-1.5 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add Department</span>
              </button>
            </div>

            {departmentsLoading ? (
              <div className="p-8 text-center text-xs text-mutedGrey">Loading academic departments...</div>
            ) : departmentsData.length === 0 ? (
              <div className="p-8 text-center text-xs text-mutedGrey bg-platinum-100 rounded-xl">
                No departments configured yet. Click "Add Department" above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                      <th className="p-3 font-bold">Code</th>
                      <th className="p-3 font-bold">Department Name</th>
                      <th className="p-3 font-bold text-center">Status</th>
                      <th className="p-3 font-bold text-center">Enrolled Students</th>
                      <th className="p-3 font-bold text-center">Active Mentors</th>
                      <th className="p-3 font-bold text-center">Faculty</th>
                      <th className="p-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-platinum-200">
                    {departmentsData.map((dept) => (
                      <tr key={dept.id} className="hover:bg-platinum-50">
                        <td className="p-3 font-mono font-bold text-mocha-700">{dept.code}</td>
                        <td className="p-3 font-semibold text-charcoal">
                          {dept.name}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            dept.status?.toLowerCase() === 'active'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-platinum-200 text-secondary-grey border border-platinum-300'
                          }`}>
                            {dept.status}
                          </span>
                        </td>
                        <td className="p-3 text-center font-bold text-charcoal">
                          {dept.student_count || 0}
                        </td>
                        <td className="p-3 text-center font-bold text-charcoal">
                          {dept.mentor_count || 0}
                        </td>
                        <td className="p-3 text-center font-bold text-charcoal">
                          {dept.faculty_count || 0}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => {
                                setSelectedDeptForRename(dept);
                                setRenameDeptName(dept.name);
                                setRenameDeptModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-white hover:bg-platinum-100 text-mocha-700 border border-platinum-300 rounded text-[11px] font-semibold transition"
                            >
                              Rename
                            </button>
                            <button
                              onClick={() => handleOpenImpactModal(dept)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                                dept.status?.toLowerCase() === 'active'
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {dept.status?.toLowerCase() === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: MENTOR CHANGE REQUESTS (Feature 4) */}
        {activeTab === 'change_requests' && (
          <div className="college-card p-6 border border-platinum-300 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
                  <RefreshCw className="w-5 h-5 text-mocha-600" />
                  <span>Student Mentor Change & Reassignment Requests</span>
                </h2>
                <p className="text-xs text-secondary-grey">
                  Review student requests for mentor reassignment across all engineering branches.
                </p>
              </div>

              {/* Status Filter & Refresh */}
              <div className="flex items-center space-x-2 self-start sm:self-auto">
                <button
                  onClick={fetchMentorChangeRequests}
                  title="Refresh requests"
                  className="p-1.5 rounded-lg bg-platinum-100 hover:bg-platinum-200 text-charcoal border border-platinum-300 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-mocha-700 ${changeRequestsLoading ? 'animate-spin' : ''}`} />
                </button>
                <div className="flex items-center space-x-1.5 bg-platinum-100 p-1 rounded-lg border border-platinum-200 text-xs">
                  {['All', 'Pending', 'Approved', 'Rejected'].map((status) => (
                    <button
                      key={status}
                      onClick={() => setChangeRequestFilter(status)}
                      className={`px-3 py-1 rounded-md font-semibold transition ${
                        changeRequestFilter === status
                          ? 'bg-mocha-500 text-white shadow-2xs'
                          : 'text-secondary-grey hover:text-charcoal'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {changeRequestsLoading ? (
              <div className="p-8 text-center text-xs text-mutedGrey flex items-center justify-center space-x-2">
                <RefreshCw className="w-4 h-4 animate-spin text-mocha-600" />
                <span>Loading mentor change requests...</span>
              </div>
            ) : changeRequestsError ? (
              <div className="p-6 text-center bg-red-50 rounded-xl border border-red-200 text-xs text-red-700 space-y-2">
                <p className="font-semibold">Failed to load mentor change requests</p>
                <p className="text-[11px] text-red-600">{changeRequestsError}</p>
                <button
                  onClick={fetchMentorChangeRequests}
                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold transition mt-1"
                >
                  Retry Request
                </button>
              </div>
            ) : changeRequests.length === 0 ? (
              <div className="p-8 text-center bg-platinum-100 rounded-xl text-xs text-secondary-grey space-y-1">
                <p className="font-semibold text-charcoal">No Mentor Change Requests</p>
                <p>No student reassignment requests have been submitted yet across any academic department.</p>
              </div>
            ) : changeRequests.filter(r => changeRequestFilter === 'All' || r.status === changeRequestFilter).length === 0 ? (
              <div className="p-8 text-center bg-platinum-100 rounded-xl text-xs text-secondary-grey space-y-1">
                <p className="font-semibold text-charcoal">No Matching Requests</p>
                <p>No mentor change requests found with status "{changeRequestFilter}".</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                      <th className="p-3 font-bold">Student</th>
                      <th className="p-3 font-bold">Department</th>
                      <th className="p-3 font-bold">Current Assigned Mentor</th>
                      <th className="p-3 font-bold">Reason</th>
                      <th className="p-3 font-bold">Additional Details</th>
                      <th className="p-3 font-bold">Date</th>
                      <th className="p-3 font-bold text-center">Status</th>
                      <th className="p-3 font-bold text-right">Review Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-platinum-200">
                    {changeRequests
                      .filter(r => changeRequestFilter === 'All' || r.status === changeRequestFilter)
                      .map((req) => (
                        <tr key={req.id} className="hover:bg-platinum-50">
                          <td className="p-3 font-semibold text-charcoal">
                            <div>{req.student_name}</div>
                            <span className="text-[10px] text-mutedGrey font-mono">Roll: {req.student_roll || req.student_college_id || 'N/A'}</span>
                          </td>
                          <td className="p-3 text-secondary-grey">{req.department || req.student_department || '—'}</td>
                          <td className="p-3 text-charcoal">
                            <div className="font-semibold">{req.mentor_name || req.current_mentor_name || 'Assigned Mentor'}</div>
                            <span className="text-[10px] text-mutedGrey">
                              {(req.mentor_job_role || req.current_mentor_job_role) && (req.mentor_company || req.current_mentor_company)
                                ? `${req.mentor_job_role || req.current_mentor_job_role} • ${req.mentor_company || req.current_mentor_company}`
                                : (req.mentor_company || req.current_mentor_company || 'Alumni')}
                            </span>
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
                                    setChangeReviewAction('Approved');
                                    setChangeReviewNotes('');
                                    setReviewChangeModalOpen(true);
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
                                    setReviewChangeModalOpen(true);
                                  }}
                                  className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-[11px] font-semibold transition"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-mutedGrey">
                                Resolved ({req.response_notes || req.reviewer_comments ? `"${req.response_notes || req.reviewer_comments}"` : 'Done'})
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

        {/* TAB: MENTORSHIP FEEDBACK OVERSIGHT (Feature 5) */}
        {activeTab === 'mentor_feedback' && (
          <div className="college-card p-6 border border-platinum-300 space-y-4">
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                ← Back to Settings Hub
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
                  <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                  <span>Student Mentorship Feedback Oversight</span>
                </h2>
                <p className="text-xs text-secondary-grey">
                  Direct student ratings and feedback on alumni mentor interactions. Preserved across reassignments.
                </p>
              </div>

              {/* Filter by star rating & Refresh */}
              <div className="flex items-center space-x-2 text-xs">
                <button
                  onClick={fetchMentorFeedbackList}
                  title="Refresh feedback"
                  className="p-1.5 rounded-lg bg-platinum-100 hover:bg-platinum-200 text-charcoal border border-platinum-300 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-mocha-700 ${feedbackLoading ? 'animate-spin' : ''}`} />
                </button>
                <span className="font-semibold text-charcoal">Filter Stars:</span>
                <select
                  value={feedbackFilterRating}
                  onChange={(e) => setFeedbackFilterRating(e.target.value)}
                  className="p-1.5 bg-platinum-100 border border-platinum-300 rounded-lg text-xs focus:outline-none focus:border-mocha-500"
                >
                  <option value="all">All Ratings</option>
                  <option value="5">5 Stars</option>
                  <option value="4">4 Stars</option>
                  <option value="3">3 Stars</option>
                  <option value="2">2 Stars</option>
                  <option value="1">1 Star</option>
                </select>
              </div>
            </div>

            {feedbackLoading ? (
              <div className="p-8 text-center text-xs text-mutedGrey flex items-center justify-center space-x-2">
                <RefreshCw className="w-4 h-4 animate-spin text-mocha-600" />
                <span>Loading mentorship feedback...</span>
              </div>
            ) : feedbackError ? (
              <div className="p-6 text-center bg-red-50 rounded-xl border border-red-200 text-xs text-red-700 space-y-2">
                <p className="font-semibold">Failed to load mentorship feedback</p>
                <p className="text-[11px] text-red-600">{feedbackError}</p>
                <button
                  onClick={fetchMentorFeedbackList}
                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold transition mt-1"
                >
                  Retry Request
                </button>
              </div>
            ) : mentorFeedbackList.length === 0 ? (
              <div className="p-8 text-center bg-platinum-100 rounded-xl text-xs text-secondary-grey space-y-1">
                <p className="font-semibold text-charcoal">No Mentorship Feedback</p>
                <p>No student feedback evaluations have been recorded yet in the program.</p>
              </div>
            ) : mentorFeedbackList.filter(f => feedbackFilterRating === 'all' || String(f.rating) === feedbackFilterRating).length === 0 ? (
              <div className="p-8 text-center bg-platinum-100 rounded-xl text-xs text-secondary-grey space-y-1">
                <p className="font-semibold text-charcoal">No Matching Feedback</p>
                <p>No mentorship feedback found matching the {feedbackFilterRating}-star rating filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mentorFeedbackList
                  .filter(f => feedbackFilterRating === 'all' || String(f.rating) === feedbackFilterRating)
                  .map((fb) => (
                    <div key={fb.id} className="p-4 bg-platinum-50 rounded-xl border border-platinum-200 space-y-2.5">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-sm text-charcoal">{fb.student_name}</span>
                            <span className="text-[10px] text-mutedGrey font-mono">Roll: {fb.student_roll || fb.student_college_id || 'N/A'}</span>
                          </div>
                          <p className="text-xs text-mocha-700 font-medium">
                            Mentored by: <strong className="text-charcoal">{fb.mentor_name}</strong> ({(fb.mentor_job_role || 'Mentor')} • {(fb.mentor_company || 'Alumni')})
                          </p>
                        </div>
                        <div className="flex items-center space-x-0.5 shrink-0">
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
                        </div>
                      </div>

                      {fb.comment ? (
                        <p className="text-xs text-secondary-grey italic bg-white p-2.5 rounded-lg border border-platinum-200">
                          "{fb.comment}"
                        </p>
                      ) : (
                        <p className="text-[11px] text-mutedGrey italic">
                          No written comment provided with star rating.
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[10px] text-mutedGrey pt-1 border-t border-platinum-200">
                        <span>Department: {fb.department || fb.student_department || '—'}</span>
                        <span>Recorded: {new Date(fb.updated_at || fb.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: EMAIL NOTIFICATIONS HISTORY */}
        {activeTab === 'email_notifications' && (
          <div className="space-y-6">
            {/* Top Bar Navigation */}
            <div className="flex items-center justify-between border-b border-platinum-200 pb-2">
              <button
                onClick={() => setActiveTab('settings')}
                className="text-xs font-bold text-mocha-700 hover:text-mocha-900 bg-platinum-100 hover:bg-platinum-200 px-3 py-1 rounded-lg transition"
              >
                Back to Settings Hub
              </button>
              <button
                onClick={fetchEmailNotifications}
                disabled={emailNotifLoading}
                className="flex items-center space-x-1 text-xs text-secondary-grey hover:text-charcoal bg-white px-2.5 py-1 rounded-lg border border-platinum-300 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${emailNotifLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Logs</span>
              </button>
            </div>

            {/* Header */}
            <div className="college-card p-6 border border-platinum-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-platinum-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-charcoal flex items-center space-x-2">
                    <Mail className="w-5 h-5 text-mocha-600" />
                    <span>Email Notification History & Delivery Audit</span>
                  </h2>
                  <p className="text-xs text-secondary-grey mt-0.5">
                    Automated email notifications dispatched to alumni and students for mentorship requests and acceptances.
                  </p>
                </div>
              </div>

              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-platinum-50 rounded-xl border border-platinum-200 flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-lg bg-lavender-200 flex items-center justify-center text-mocha-700 shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-mutedGrey block">Total Dispatched</span>
                    <span className="text-base font-extrabold text-charcoal">{emailNotifMetrics.total}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200 flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-800 block">Delivered / Sent</span>
                    <span className="text-base font-extrabold text-emerald-900">{emailNotifMetrics.sent}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-red-50/50 rounded-xl border border-red-200 flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-lg bg-red-100 flex items-center justify-center text-red-700 shrink-0">
                    <XCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-red-800 block">Failed Deliveries</span>
                    <span className="text-base font-extrabold text-red-900">{emailNotifMetrics.failed}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-amber-50/50 rounded-xl border border-amber-200 flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-800 block">Pending Queue</span>
                    <span className="text-base font-extrabold text-amber-900">{emailNotifMetrics.pending}</span>
                  </div>
                </div>
              </div>

              {/* Filters and Search Toolbar */}
              <div className="p-3 bg-platinum-50 rounded-xl border border-platinum-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-mutedGrey font-medium">Status:</span>
                    <select
                      value={emailNotifFilterStatus}
                      onChange={(e) => { setEmailNotifFilterStatus(e.target.value); }}
                      className="p-1.5 bg-white border border-platinum-300 rounded-lg text-xs focus:outline-none focus:border-mocha-500"
                    >
                      <option value="all">All Statuses</option>
                      <option value="Sent">Sent (Delivered)</option>
                      <option value="Failed">Failed (Error)</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <span className="text-mutedGrey font-medium">Type:</span>
                    <select
                      value={emailNotifFilterType}
                      onChange={(e) => { setEmailNotifFilterType(e.target.value); }}
                      className="p-1.5 bg-white border border-platinum-300 rounded-lg text-xs focus:outline-none focus:border-mocha-500"
                    >
                      <option value="all">All Notification Types</option>
                      <option value="request_received">Student Mentor Request</option>
                      <option value="request_accepted">Mentor Request Accepted</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search email or user..."
                      value={emailNotifSearch}
                      onChange={(e) => setEmailNotifSearch(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') fetchEmailNotifications(); }}
                      className="p-1.5 pl-7 bg-white border border-platinum-300 rounded-lg text-xs focus:outline-none focus:border-mocha-500 w-48 sm:w-56"
                    />
                    <Search className="w-3.5 h-3.5 text-mutedGrey absolute left-2 top-2" />
                  </div>
                  <button
                    onClick={fetchEmailNotifications}
                    className="px-3 py-1.5 bg-mocha-600 hover:bg-mocha-700 text-white rounded-lg font-semibold text-xs transition"
                  >
                    Filter
                  </button>
                  {(emailNotifFilterStatus !== 'all' || emailNotifFilterType !== 'all' || emailNotifSearch) && (
                    <button
                      onClick={() => {
                        setEmailNotifFilterStatus('all');
                        setEmailNotifFilterType('all');
                        setEmailNotifSearch('');
                        setTimeout(fetchEmailNotifications, 0);
                      }}
                      className="px-2.5 py-1.5 bg-platinum-200 hover:bg-platinum-300 text-charcoal rounded-lg text-xs transition"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Error banner if any */}
              {emailNotifError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{emailNotifError}</span>
                </div>
              )}

              {/* Notification Table */}
              {emailNotifLoading ? (
                <div className="py-12 text-center text-xs text-secondary-grey">
                  <div className="w-8 h-8 border-3 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  Loading notification delivery records...
                </div>
              ) : emailNotifications.length === 0 ? (
                <div className="py-10 text-center text-xs text-secondary-grey bg-platinum-50 rounded-xl border border-platinum-200">
                  <Mail className="w-8 h-8 text-mutedGrey mx-auto mb-2 opacity-50" />
                  <p className="font-semibold text-charcoal">No Email Notifications Found</p>
                  <p className="text-[11px] text-mutedGrey mt-0.5">
                    No notification logs match your current filter criteria. Notifications are automatically recorded when students send requests and alumni accept them.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-platinum-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-platinum-100 text-[10px] text-mutedGrey uppercase border-b border-platinum-200 font-bold">
                      <tr>
                        <th className="p-3">Date & Time</th>
                        <th className="p-3">Type</th>
                        <th className="p-3">Recipient Email</th>
                        <th className="p-3">Recipient Name / Role</th>
                        <th className="p-3 text-center">Req ID</th>
                        <th className="p-3 text-center">Status</th>
                        <th className="p-3 text-center">Retries</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-platinum-200 bg-white">
                      {emailNotifications.map((notif) => {
                        const isFailed = notif.status === 'Failed';
                        const isSent = notif.status === 'Sent';
                        return (
                          <tr key={notif.id} className="hover:bg-platinum-50 transition">
                            <td className="p-3 whitespace-nowrap text-[11px] text-secondary-grey">
                              {new Date(notif.created_at).toLocaleString([], {
                                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                              })}
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              {notif.notification_type === 'request_received' ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-lavender-100 text-mocha-800 border border-lavender-200">
                                  Mentor Request
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  Request Accepted
                                </span>
                              )}
                            </td>
                            <td className="p-3 font-mono text-[11px] text-charcoal">
                              {notif.recipient_email}
                            </td>
                            <td className="p-3">
                              <span className="font-semibold text-charcoal block">{notif.recipient_name || 'User'}</span>
                              <span className="text-[10px] text-mutedGrey uppercase font-medium">{notif.recipient_role || 'User'}</span>
                            </td>
                            <td className="p-3 text-center font-mono text-[11px] text-secondary-grey">
                              #{notif.request_id}
                            </td>
                            <td className="p-3 text-center whitespace-nowrap">
                              {isSent && (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Sent</span>
                                </span>
                              )}
                              {isFailed && (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                                  <XCircle className="w-3 h-3 text-red-600" />
                                  <span>Failed</span>
                                </span>
                              )}
                              {!isSent && !isFailed && (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>Pending</span>
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center text-[11px] font-medium text-secondary-grey">
                              {notif.retry_count || 0}/5
                            </td>
                            <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                onClick={() => setSelectedNotifForDetails(notif)}
                                className="px-2 py-1 bg-platinum-100 hover:bg-platinum-200 text-charcoal rounded text-[11px] font-semibold transition"
                              >
                                View Details
                              </button>
                              {isFailed && (
                                <button
                                  onClick={() => handleRetryEmailNotification(notif.id)}
                                  disabled={retryingNotifId === notif.id}
                                  className="px-2 py-1 bg-mocha-600 hover:bg-mocha-700 disabled:opacity-50 text-white rounded text-[11px] font-semibold transition inline-flex items-center space-x-1"
                                >
                                  {retryingNotifId === notif.id ? (
                                    <>
                                      <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                                      <span>Retrying...</span>
                                    </>
                                  ) : (
                                    <span>Retry Email</span>
                                  )}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* MODAL: Email Notification Details */}
      {selectedNotifForDetails && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-lavender-200" />
                <h3 className="font-bold text-sm">Email Notification Details (Record #{selectedNotifForDetails.id})</h3>
              </div>
              <button onClick={() => setSelectedNotifForDetails(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-platinum-50 p-3.5 rounded-xl border border-platinum-200">
                <div>
                  <span className="text-[10px] text-mutedGrey uppercase font-semibold block">Notification Type</span>
                  <span className="font-bold text-charcoal">
                    {selectedNotifForDetails.notification_type === 'request_received' ? 'Student Mentor Request' : 'Mentor Request Accepted'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-mutedGrey uppercase font-semibold block">Match Request ID</span>
                  <span className="font-mono font-bold text-charcoal">#{selectedNotifForDetails.request_id}</span>
                </div>
                <div>
                  <span className="text-[10px] text-mutedGrey uppercase font-semibold block">Delivery Status</span>
                  <span className={`inline-block font-bold px-2 py-0.5 rounded text-[10px] mt-0.5 ${
                    selectedNotifForDetails.status === 'Sent' ? 'bg-emerald-100 text-emerald-800' :
                    selectedNotifForDetails.status === 'Failed' ? 'bg-red-100 text-red-800' :
                    'bg-amber-100 text-amber-800'
                  }`}>
                    {selectedNotifForDetails.status}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-mutedGrey uppercase font-semibold block">Retry Attempts</span>
                  <span className="font-bold text-charcoal">{selectedNotifForDetails.retry_count || 0} of 5</span>
                </div>
              </div>

              <div className="bg-platinum-50 p-3.5 rounded-xl border border-platinum-200 space-y-1">
                <span className="text-[10px] text-mutedGrey uppercase font-semibold block">Recipient Destination</span>
                <p className="font-mono font-bold text-charcoal text-xs">{selectedNotifForDetails.recipient_email}</p>
                <p className="text-secondary-grey text-[11px]">
                  Recipient: <strong className="text-charcoal">{selectedNotifForDetails.recipient_name || 'N/A'}</strong> ({selectedNotifForDetails.recipient_role || 'User'}, User ID #{selectedNotifForDetails.recipient_user_id})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="text-mutedGrey block font-medium">Created:</span>
                  <span className="text-charcoal font-semibold">{new Date(selectedNotifForDetails.created_at).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-mutedGrey block font-medium">Delivered / Sent At:</span>
                  <span className="text-charcoal font-semibold">{selectedNotifForDetails.sent_at ? new Date(selectedNotifForDetails.sent_at).toLocaleString() : 'Not delivered yet'}</span>
                </div>
              </div>

              {selectedNotifForDetails.error_message && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs space-y-1">
                  <span className="font-bold text-red-800 flex items-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                    <span>Error / Failure Reason:</span>
                  </span>
                  <p className="font-mono text-[11px] text-red-700 bg-white p-2 rounded border border-red-100 overflow-x-auto">
                    {selectedNotifForDetails.error_message}
                  </p>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setSelectedNotifForDetails(null)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100 transition"
                >
                  Close
                </button>
                {selectedNotifForDetails.status === 'Failed' && (
                  <button
                    type="button"
                    onClick={() => handleRetryEmailNotification(selectedNotifForDetails.id)}
                    disabled={retryingNotifId === selectedNotifForDetails.id}
                    className="px-4 py-2 bg-mocha-600 hover:bg-mocha-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition flex items-center space-x-1.5"
                  >
                    {retryingNotifId === selectedNotifForDetails.id ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Retrying Delivery...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retry Notification Now</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add Academic Department (Feature 2) */}
      {addDeptModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-lavender-200" />
                <h3 className="font-bold text-sm">Add Academic Department</h3>
              </div>
              <button onClick={() => setAddDeptModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateDepartment} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Department Code *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MECH, CIVIL, AI_ML"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 font-mono focus:outline-none focus:border-mocha-500 uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Full Department Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Artificial Intelligence & Machine Learning"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>
              <p className="text-[11px] text-secondary-grey leading-tight">
                New departments immediately become available for student, mentor, and faculty registrations across the platform.
              </p>
              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setAddDeptModalOpen(false)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deptSaving}
                  className="px-5 py-2 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
                >
                  {deptSaving ? 'Creating...' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Rename Academic Department (Feature 2) */}
      {renameDeptModalOpen && selectedDeptForRename && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Rename Department: {selectedDeptForRename.code}</h3>
              <button onClick={() => setRenameDeptModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleRenameDepartment} className="p-6 space-y-4">
              <div className="p-3 bg-lavender-50 rounded-lg border border-lavender-200 text-xs text-mocha-900 leading-relaxed">
                Renaming will safely update this department across all associated student records, mentor profiles, faculty permissions, and audit logs.
              </div>
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  New Department Name *
                </label>
                <input
                  type="text"
                  required
                  value={renameDeptName}
                  onChange={(e) => setRenameDeptName(e.target.value)}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setRenameDeptModalOpen(false)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deptSaving}
                  className="px-5 py-2 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
                >
                  {deptSaving ? 'Saving...' : 'Confirm Rename'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Department Status Toggle & Impact Warning (Feature 2) */}
      {impactModalOpen && selectedDeptForImpact && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className={`${
              selectedDeptForImpact.status?.toLowerCase() === 'active' ? 'bg-amber-600' : 'bg-emerald-600'
            } text-white px-6 py-4 flex items-center justify-between`}>
              <div className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-white" />
                <h3 className="font-bold text-sm">
                  {selectedDeptForImpact.status?.toLowerCase() === 'active' ? 'Deactivate Department' : 'Reactivate Department'}: {selectedDeptForImpact.name}
                </h3>
              </div>
              <button onClick={() => setImpactModalOpen(false)}><X className="w-4 h-4 text-white" /></button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              {selectedDeptForImpact.status?.toLowerCase() === 'active' ? (
                <>
                  <div className="p-3 bg-amber-50 rounded-lg border border-amber-300 text-amber-900 leading-relaxed font-medium">
                    Warning: Deactivating an academic department will hide it from future student, mentor, and faculty registration options.
                  </div>
                  <div className="space-y-2">
                    <span className="font-bold text-charcoal block">Department Impact Analysis:</span>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200">
                        <span className="block text-lg font-bold text-charcoal">{deptImpactData?.enrolled_students ?? selectedDeptForImpact.student_count ?? 0}</span>
                        <span className="text-[10px] text-mutedGrey">Enrolled Students</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200">
                        <span className="block text-lg font-bold text-charcoal">{deptImpactData?.active_mentors ?? selectedDeptForImpact.mentor_count ?? 0}</span>
                        <span className="text-[10px] text-mutedGrey">Active Mentors</span>
                      </div>
                      <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200">
                        <span className="block text-lg font-bold text-charcoal">{deptImpactData?.faculty_coordinators ?? selectedDeptForImpact.faculty_count ?? 0}</span>
                        <span className="text-[10px] text-mutedGrey">Faculty Staff</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-secondary-grey pt-1">
                      Existing users and historical mentorship assignments in this department will remain preserved. Only new registrations will be prevented from selecting this department.
                    </p>
                  </div>
                </>
              ) : (
                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-300 text-emerald-900 leading-relaxed">
                  Reactivating this department will immediately make it selectable again on the public registration forms for students, mentors, and faculty.
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setImpactModalOpen(false)}
                  className="px-4 py-2 border border-platinum-300 rounded-lg text-xs font-semibold text-secondary-grey hover:bg-platinum-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deptTogglingStatus}
                  onClick={handleToggleDepartmentStatus}
                  className={`px-5 py-2 text-white rounded-lg text-xs font-semibold transition ${
                    selectedDeptForImpact.status?.toLowerCase() === 'active'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {deptTogglingStatus
                    ? 'Updating...'
                    : selectedDeptForImpact.status?.toLowerCase() === 'active'
                    ? 'Confirm Deactivation'
                    : 'Confirm Reactivation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Review Mentor Change Request (Feature 4) */}
      {reviewChangeModalOpen && selectedChangeRequest && (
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
              <button onClick={() => setReviewChangeModalOpen(false)}><X className="w-4 h-4 text-white" /></button>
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
                  Approving this request will safely conclude the current mentor assignment (marked as completed), notify the student, and enable them to request or receive a new alumni mentor.
                </div>
              ) : (
                <div className="p-3 bg-red-50 rounded-lg border border-red-200 text-red-900 leading-relaxed text-[11px]">
                  Declining this request will keep the student's current mentor assignment active and send your notes to the student.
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
                  onClick={() => setReviewChangeModalOpen(false)}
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

      {/* MODAL 1: Manual Mentor Assignment Console */}
      {manualAssignModalOpen && selectedStudentForAssign && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base leading-tight">Assign Primary Alumni Mentor</h3>
                <p className="text-xs text-lavender-200">
                  Select an approved alumni mentor with available mentee capacity
                </p>
              </div>
              <button onClick={() => setManualAssignModalOpen(false)} className="text-white hover:text-lavender-200 text-lg">✕</button>
            </div>

            <form onSubmit={handleManualAssignSubmit} className="p-6 space-y-4">
              {/* Student Details Summary */}
              <div className="p-4 bg-lavender-50 rounded-lg border border-lavender-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-charcoal text-sm">{selectedStudentForAssign.name}</span>
                  <span className="bg-mocha-100 text-mocha-900 font-bold px-2 py-0.5 rounded text-[10px]">
                    Roll: {selectedStudentForAssign.student_id}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-secondary-grey">
                  <div><strong>Department:</strong> {selectedStudentForAssign.department}</div>
                  <div><strong>Academic Year:</strong> {selectedStudentForAssign.academic_year} (Sec {selectedStudentForAssign.section || 'A'})</div>
                  <div><strong>Interests:</strong> {selectedStudentForAssign.career_interests || 'General guidance'}</div>
                  <div><strong>Skills to Develop:</strong> {selectedStudentForAssign.skills_to_develop || 'N/A'}</div>
                </div>
                {selectedStudentForAssign.mentor_name && (
                  <div className="text-amber-800 font-semibold pt-1">
                    Currently assigned to: {selectedStudentForAssign.mentor_name}. Confirming a new assignment will reassign this student.
                  </div>
                )}
              </div>

              {/* Mentor Selection */}
              <div>
                <label className="block text-xs font-bold text-charcoal mb-1">
                  Select Approved Alumni Mentor *
                </label>
                <select
                  required
                  value={selectedMentorForAssign}
                  onChange={(e) => setSelectedMentorForAssign(e.target.value)}
                  className="w-full text-xs p-2.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                >
                  <option value="">-- Choose an Available Mentor --</option>
                  {mentors
                    .filter(m => m.approval_status === 'approved' && m.user_status !== 'suspended' && m.status !== 'suspended')
                    .map((m) => {
                      const active = m.active_mentees || 0;
                      const max = m.max_mentees || 3;
                      const avail = Math.max(0, max - active);
                      const isFull = avail === 0 || active >= max;
                      return (
                        <option key={m.id} value={m.id} disabled={isFull}>
                          {m.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')} — {m.department} ({m.job_role || 'Alumni'} at {m.company || 'Alumni'}) [{active}/{max} mentees | {avail} slots avail{isFull ? ' - FULL' : ''}]
                        </option>
                      );
                    })}
                </select>
                <p className="text-[11px] text-mutedGrey mt-1">
                  Only approved active mentors with available capacity slots (capacity &gt; active mentees) can receive assignments.
                </p>
              </div>

              {/* Assignment Notes */}
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Administrative Assignment Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Assigned based on student career interest alignment in Cloud Computing..."
                  value={assignmentNotes}
                  onChange={(e) => setAssignmentNotes(e.target.value)}
                  className="w-full text-xs p-2.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                ></textarea>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setManualAssignModalOpen(false)}
                  className="px-4 py-2 text-xs text-secondary-grey hover:bg-platinum-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedMentorForAssign || assigningLoading}
                  className="px-5 py-2 text-xs font-bold text-white bg-mocha-500 hover:bg-mocha-600 rounded-lg transition shadow-xs disabled:opacity-50"
                >
                  {assigningLoading ? 'Assigning...' : 'Confirm Assignment ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Individual Mentor Capacity Management */}
      {capacityModalOpen && selectedMentorForCapacity && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base leading-tight">Edit Mentoring Capacity</h3>
                <p className="text-xs text-lavender-200">
                  {selectedMentorForCapacity.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                </p>
              </div>
              <button onClick={() => setCapacityModalOpen(false)} className="text-white hover:text-lavender-200 text-lg">✕</button>
            </div>

            <form onSubmit={handleUpdateMentorCapacity} className="p-6 space-y-4">
              <div className="p-3 bg-platinum-50 rounded-lg border border-platinum-200 text-xs space-y-1">
                <div><strong>Department:</strong> {selectedMentorForCapacity.department}</div>
                <div><strong>Professional Role:</strong> {selectedMentorForCapacity.job_role} at {selectedMentorForCapacity.company}</div>
                <div><strong>Current Active Mentees:</strong> {selectedMentorForCapacity.active_mentees || 0} students</div>
                <div><strong>Current Capacity:</strong> {selectedMentorForCapacity.max_mentees || 3} students</div>
              </div>

              <div>
                <label className="block text-xs font-bold text-charcoal mb-1">
                  Maximum Mentee Capacity *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={newCapacityInput}
                  onChange={(e) => setNewCapacityInput(parseInt(e.target.value, 10) || 1)}
                  className="w-full text-xs p-2.5 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 font-mono text-charcoal font-bold"
                />
                <p className="text-[11px] text-mutedGrey mt-1">
                  Enter a positive integer representing the maximum number of students this mentor can guide simultaneously.
                </p>
              </div>

              {parseInt(newCapacityInput, 10) < (selectedMentorForCapacity.active_mentees || 0) && (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-900">
                  <strong>Notice:</strong> The new capacity ({newCapacityInput}) is less than current active mentees ({selectedMentorForCapacity.active_mentees}). This mentor will be designated as <strong>Over Capacity</strong>. Existing student-mentor relationships will remain active and intact, but new assignments will be blocked.
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setCapacityModalOpen(false)}
                  className="px-4 py-2 text-xs text-secondary-grey hover:bg-platinum-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={capacitySaving}
                  className="px-5 py-2 text-xs font-bold text-white bg-mocha-500 hover:bg-mocha-600 rounded-lg transition shadow-xs disabled:opacity-50"
                >
                  {capacitySaving ? 'Saving...' : 'Save Capacity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2.2: Two-Step Confirmation for Safe Account Removal */}
      {deactivateModalOpen && selectedUserForDeactivation && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-red-700 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-5 h-5 text-red-200" />
                <h3 className="font-bold text-base">Confirm Account Deactivation</h3>
              </div>
              <button onClick={() => setDeactivateModalOpen(false)} className="text-white hover:text-red-200 text-lg">✕</button>
            </div>

            <form onSubmit={handleDeactivateUserSubmit} className="p-6 space-y-4">
              {/* Account Details */}
              <div className="p-4 bg-red-50 rounded-lg border border-red-200 space-y-1.5 text-xs">
                <div className="font-bold text-charcoal text-sm">
                  {selectedUserForDeactivation.name?.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                </div>
                <div className="text-secondary-grey">
                  <strong>Role:</strong> {selectedUserForDeactivation.roleName || selectedUserForDeactivation.role || 'User'}
                </div>
                <div className="text-secondary-grey">
                  <strong>Department:</strong> {selectedUserForDeactivation.department || 'N/A'}
                </div>
                <div className="text-secondary-grey">
                  <strong>Email:</strong> {selectedUserForDeactivation.college_email || selectedUserForDeactivation.email}
                </div>
                {selectedUserForDeactivation.active_mentees !== undefined && (
                  <div className="text-secondary-grey">
                    <strong>Active Mentees:</strong> {selectedUserForDeactivation.active_mentees}
                  </div>
                )}
                {selectedUserForDeactivation.mentor_name && (
                  <div className="text-secondary-grey">
                    <strong>Assigned Mentor:</strong> {selectedUserForDeactivation.mentor_name}
                  </div>
                )}
              </div>

              {/* Unambiguous Warning */}
              <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-300 text-xs text-charcoal space-y-1">
                <p className="font-bold text-red-800">Consequences of Deactivation:</p>
                <p className="text-[11px] text-secondary-grey">
                  1. The user will be safely suspended and blocked from portal login.<br />
                  2. All mentorship assignments, historical records, and student links are strictly preserved.<br />
                  3. An immutable audit trail entry is recorded.<br />
                  4. The account can be reactivated at any time by an administrator.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Reason for Deactivation (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Temporary leave of absence / Account audit"
                  value={deactivationReason}
                  onChange={(e) => setDeactivationReason(e.target.value)}
                  className="w-full text-xs p-2 bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
                />
              </div>

              {/* Two-step Buttons */}
              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setDeactivateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-charcoal bg-platinum-200 hover:bg-platinum-300 rounded-lg transition"
                >
                  Cancel (Keep Active)
                </button>
                <button
                  type="submit"
                  disabled={deactivatingLoading}
                  className="px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition shadow-xs disabled:opacity-50"
                >
                  {deactivatingLoading ? 'Deactivating...' : 'Confirm Deactivation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create Event */}
      {eventModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-500 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Publish College Event</h3>
              <button onClick={() => setEventModalOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleCreateEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Event Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alumni Career AMA"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <CalendarDatePicker
                  label="Date *"
                  required
                  placeholder="Select event date"
                  minDate={new Date().toISOString().split('T')[0]}
                  value={eventForm.date}
                  onChange={(date) => setEventForm({ ...eventForm, date })}
                />
              </div>

              <div>
                <TimeRangePicker12Hour
                  fromLabel="From Time *"
                  toLabel="To Time *"
                  startTime={eventStartTime}
                  endTime={eventEndTime}
                  onStartTimeChange={setEventStartTime}
                  onEndTimeChange={setEventEndTime}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Speaker *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Arvind Sharma"
                    value={eventForm.speaker}
                    onChange={(e) => setEventForm({ ...eventForm, speaker: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Speaker Role</label>
                  <input
                    type="text"
                    placeholder="e.g. Staff Architect at Google"
                    value={eventForm.speaker_role}
                    onChange={(e) => setEventForm({ ...eventForm, speaker_role: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Location / Venue *</label>
                <input
                  type="text"
                  required
                  placeholder="Auditorium B & Online Stream"
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Event synopsis..."
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-mutedGrey"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold rounded-lg"
                >
                  Publish Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Full Profile Viewer for Students and Mentors */}
      {profileModalData && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-platinum-300 overflow-hidden my-8">
            {/* Modal Header */}
            <div className="bg-mocha-600 text-white p-5 flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-extrabold text-lg border border-white/20">
                  {profileModalData.type === 'student' ? 'STU' : 'ALM'}
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-extrabold text-base text-white">
                      {profileModalData.person.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                    </h3>
                    <span className="text-[10px] bg-lavender-300 text-mocha-900 font-bold px-2 py-0.5 rounded uppercase">
                      {profileModalData.type === 'student' ? 'Student Mentee' : 'Alumni Mentor'}
                    </span>
                  </div>
                  <p className="text-xs text-platinum-200 mt-0.5">
                    {profileModalData.type === 'student'
                      ? `Roll: ${profileModalData.person.student_id} • ${profileModalData.person.department}`
                      : `${profileModalData.person.job_role} at ${profileModalData.person.company} • Batch '${String(profileModalData.person.graduation_year).slice(-2)}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setProfileModalData(null)}
                className="text-platinum-200 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              
              {/* STUDENT PROFILE DETAILS */}
              {profileModalData.type === 'student' && (
                <>
                  {/* Contact & Account Credentials */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      1. Contact & Identity Credentials
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3 rounded-xl border border-platinum-200">
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">College Email</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.college_email || profileModalData.person.email}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Personal Email Address</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.personal_email || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Contact Phone Number</span>
                        <span className="font-semibold text-charcoal font-mono">{profileModalData.person.phone || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Registration Date</span>
                        <span className="font-semibold text-charcoal">
                          {new Date(profileModalData.person.registration_date || profileModalData.person.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Academic Profile */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      2. Academic Standing & Preferences
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3 rounded-xl border border-platinum-200">
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Department / Discipline</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.department}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Current Course / Year</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.academic_year}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Preferred Meeting Mode</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.preferred_meeting_mode || 'Hybrid'}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Preferred Language</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.preferred_language || 'English'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Mentorship Goals */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      3. Career Interests & Mentorship Objectives
                    </h4>
                    <div className="space-y-2 bg-platinum-100 p-3 rounded-xl border border-platinum-200">
                      <div>
                        <strong className="text-charcoal block mb-0.5">Primary Career Interests:</strong>
                        <p className="text-secondary-grey">{profileModalData.person.career_interests || '—'}</p>
                      </div>
                      <div>
                        <strong className="text-charcoal block mb-0.5">Skills to Develop:</strong>
                        <p className="text-secondary-grey">{profileModalData.person.skills_to_develop || '—'}</p>
                      </div>
                      <div>
                        <strong className="text-charcoal block mb-0.5">Mentoring Goals & Focus Areas:</strong>
                        <p className="text-secondary-grey">{profileModalData.person.mentoring_goals || '—'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Mentorship Status */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      4. Current Mentorship Assignment Status
                    </h4>
                    <div className="p-3 bg-white rounded-xl border border-platinum-200">
                      {profileModalData.person.mentor_name ? (
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 inline-flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Active Mentor Match</span>
                          </span>
                          <h5 className="font-bold text-sm text-charcoal pt-1">
                            {profileModalData.person.mentor_name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                          </h5>
                          <p className="text-secondary-grey">
                            {profileModalData.person.mentor_job_role} at {profileModalData.person.mentor_company} • {profileModalData.person.mentor_email}
                          </p>
                          {profileModalData.person.assigned_at && (
                            <p className="text-[11px] text-mutedGrey">
                              Assigned on: {new Date(profileModalData.person.assigned_at).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 text-amber-800">
                          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Status: <strong>Unassigned (Pending Match)</strong>. This student is currently available for mentor matching.</span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* ALUMNI MENTOR PROFILE DETAILS */}
              {profileModalData.type === 'mentor' && (
                <>
                  {/* Professional Background */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      1. Professional Role & Industry Experience
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3 rounded-xl border border-platinum-200">
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Current Organization / Company</span>
                        <span className="font-bold text-charcoal">{profileModalData.person.company}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Job Title / Role</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.job_role}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Industry Sector</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.industry}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Total Experience</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.years_of_experience} years</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Areas of Expertise</span>
                        <span className="font-medium text-charcoal">{profileModalData.person.areas_of_expertise}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Preferred Mentoring Topics</span>
                        <span className="font-medium text-charcoal">{profileModalData.person.preferred_mentoring_topics}</span>
                      </div>
                    </div>
                  </div>

                  {/* College Credentials & Contact */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      2. Alumni Credentials & Contact Channels
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3 rounded-xl border border-platinum-200">
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Department Graduated From</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.department}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Graduation Year (Batch)</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.graduation_year}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Alumni ID Number</span>
                        <span className="font-semibold text-charcoal font-mono">{profileModalData.person.alumni_id || 'Not specified'}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">College / Professional Email</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.college_email || profileModalData.person.email}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Personal Email</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.personal_email || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Contact Phone Number</span>
                        <span className="font-semibold text-charcoal font-mono">{profileModalData.person.phone || 'Not provided'}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Registration Date</span>
                        <span className="font-semibold text-charcoal">
                          {new Date(profileModalData.person.registration_date || profileModalData.person.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Mentoring Capacity & Schedule */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      3. Mentorship Logistics, Schedule & Capacity
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-platinum-100 p-3 rounded-xl border border-platinum-200">
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Approval Status</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                          profileModalData.person.approval_status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : profileModalData.person.approval_status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {profileModalData.person.approval_status}
                        </span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Mentee Load & Capacity</span>
                        <span className="font-bold text-charcoal">
                          {profileModalData.person.active_mentees || 0} / {profileModalData.person.max_mentees || 3} Mentees
                        </span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Availability Schedule</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.availability_schedule || 'Flexible'}</span>
                      </div>
                      <div>
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Preferred Meeting Mode</span>
                        <span className="font-semibold text-charcoal">{profileModalData.person.preferred_meeting_mode || 'Hybrid'}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Preferred Student Target</span>
                        <span className="font-semibold text-charcoal">
                          {profileModalData.person.preferred_student_department || 'All Departments'} • {profileModalData.person.preferred_student_year || 'All Years'}
                        </span>
                      </div>
                      {profileModalData.person.meeting_link && (
                        <div className="sm:col-span-2">
                          <span className="text-mutedGrey block text-[10px] uppercase font-semibold">Meeting Link</span>
                          <span className="text-mocha-600 font-mono underline break-all">{profileModalData.person.meeting_link}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Biography */}
                  <div className="space-y-1">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-mocha-700 border-b border-platinum-200 pb-1">
                      4. Biography / Background Statement
                    </h4>
                    <p className="bg-platinum-100 p-3 rounded-xl border border-platinum-200 text-secondary-grey leading-relaxed">
                      {profileModalData.person.bio}
                    </p>
                  </div>
                </>
              )}

            </div>

            {/* Modal Footer */}
            <div className="bg-platinum-100 p-4 border-t border-platinum-200 flex justify-end">
              <button
                onClick={() => setProfileModalData(null)}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-mocha-500 hover:bg-mocha-600 text-white transition shadow-xs"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Faculty Permissions Management */}
      {facultyPermissionsModal && (() => {
        const default10List = [
          { permission_key: 'view_department_records', name: 'View Department Records', description: 'Browse student and alumni rosters isolated strictly to own academic department.', is_system: 1, is_active: 1, associated_action: 'view_department_records' },
          { permission_key: 'track_verification_status', name: 'Track Verification Status', description: 'Monitor profile verification status and completeness metrics for departmental members.', is_system: 1, is_active: 1, associated_action: 'track_verification_status' },
          { permission_key: 'report_record_errors', name: 'Report Record Errors', description: 'Flag inaccurate student or mentor data and submit discrepancy reports to administration.', is_system: 1, is_active: 1, associated_action: 'report_record_errors' },
          { permission_key: 'approve_student_records', name: 'Approve Student Records', description: 'Authorize and verify student registrations and academic eligibility within the department.', is_system: 1, is_active: 1, associated_action: 'approve_student_records' },
          { permission_key: 'approve_alumni_records', name: 'Approve Alumni Records', description: 'Verify and approve graduating alumni mentors registering under this department.', is_system: 1, is_active: 1, associated_action: 'approve_alumni_records' },
          { permission_key: 'launch_mentoring_rounds', name: 'Launch Mentoring Rounds', description: 'Open and coordinate departmental mentoring application cycles and cohorts.', is_system: 1, is_active: 1, associated_action: 'launch_mentoring_rounds' },
          { permission_key: 'match_students_mentors', name: 'Match Students & Mentors', description: 'Pair unassigned departmental students with available departmental alumni mentors.', is_system: 1, is_active: 1, associated_action: 'match_students_mentors' },
          { permission_key: 'manage_department_workflows', name: 'Manage Department Workflows', description: 'Configure departmental rules, onboarding checklists, and mentorship workflows.', is_system: 1, is_active: 1, associated_action: 'manage_department_workflows' },
          { permission_key: 'view_department_reports', name: 'View Department Reports', description: 'Access real-time departmental statistics, mentoring engagement, and feedback metrics.', is_system: 1, is_active: 1, associated_action: 'view_department_reports' },
          { permission_key: 'export_department_reports', name: 'Export Department Reports', description: 'Download departmental analytics and rosters in PDF, Excel (.xlsx), and CSV formats.', is_system: 1, is_active: 1, associated_action: 'export_department_reports' }
        ];

        const allDisplayPerms = systemPermissions.length > 0 ? systemPermissions : default10List;
        const activePermsList = allDisplayPerms.filter(p => p.is_active === 1);

        return (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-platinum-300 overflow-hidden my-8">
              <div className="bg-mocha-600 text-white p-5 flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-bold border border-white/20">
                    <KeyRound className="w-5 h-5 text-lavender-200" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-base text-white">Granular Faculty Permissions</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPermissionError('');
                          setNewPermissionForm({ name: '', description: '', associated_action: 'none' });
                          setNewPermissionModalOpen(true);
                        }}
                        className="px-2.5 py-1 bg-lavender-200 hover:bg-lavender-300 text-mocha-900 rounded-lg text-xs font-bold transition inline-flex items-center space-x-1 shadow-xs"
                        title="Create a new custom faculty permission"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ New Permission</span>
                      </button>
                    </div>
                    <p className="text-xs text-platinum-200 mt-0.5">
                      {facultyPermissionsModal.faculty.name} ({facultyPermissionsModal.faculty.designation}) • {facultyPermissionsModal.faculty.department}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setFacultyPermissionsModal(null)}
                  className="text-platinum-200 hover:text-white p-1 text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 max-h-[65vh] overflow-y-auto space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-platinum-200 pb-3">
                  <span className="text-xs text-secondary-grey font-semibold">
                    {facultyPermissionsModal.perms.length} of {activePermsList.length} active permissions currently granted
                  </span>
                  <div className="flex items-center space-x-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setNewPermissionError('');
                        setNewPermissionForm({ name: '', description: '', associated_action: 'none' });
                        setNewPermissionModalOpen(true);
                      }}
                      className="px-2.5 py-1 bg-mocha-600 hover:bg-mocha-700 text-white rounded font-bold transition inline-flex items-center space-x-1"
                    >
                      <Plus className="w-3 h-3 text-lavender-200" />
                      <span>+ New Permission</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFacultyPermissionsModal({
                        ...facultyPermissionsModal,
                        perms: activePermsList.map(p => p.permission_key || p.key)
                      })}
                      className="px-2.5 py-1 bg-lavender-100 hover:bg-lavender-200 text-mocha-900 rounded font-semibold transition"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setFacultyPermissionsModal({
                        ...facultyPermissionsModal,
                        perms: []
                      })}
                      className="px-2.5 py-1 bg-platinum-100 hover:bg-platinum-200 text-charcoal rounded font-semibold transition"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {allDisplayPerms.map(p => {
                    const permKey = p.permission_key || p.key;
                    const permName = p.name || p.label;
                    const permDesc = p.description || p.desc;
                    const isChecked = facultyPermissionsModal.perms.includes(permKey);
                    const isDeactivated = p.is_active === 0;
                    const isSystem = p.is_system === 1;

                    return (
                      <div
                        key={permKey}
                        className={`p-3 rounded-xl border transition ${
                          isDeactivated
                            ? 'bg-platinum-100/70 border-platinum-200 opacity-75'
                            : isChecked
                            ? 'bg-lavender-50/70 border-mocha-300 shadow-2xs'
                            : 'bg-platinum-50 border-platinum-200 hover:bg-platinum-100/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex items-start space-x-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              disabled={isDeactivated}
                              checked={isChecked && !isDeactivated}
                              onChange={(e) => {
                                if (isDeactivated) return;
                                const newPerms = e.target.checked
                                  ? [...facultyPermissionsModal.perms, permKey]
                                  : facultyPermissionsModal.perms.filter(k => k !== permKey);
                                setFacultyPermissionsModal({
                                  ...facultyPermissionsModal,
                                  perms: newPerms
                                });
                              }}
                              className="mt-0.5 w-4 h-4 text-mocha-600 rounded border-platinum-300 focus:ring-mocha-500 disabled:opacity-40"
                            />
                            <div className="flex-1 text-xs">
                              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                <span className={`font-bold ${isDeactivated ? 'text-secondary-grey line-through' : 'text-charcoal'}`}>
                                  {permName}
                                </span>
                                {isSystem ? (
                                  <span className="text-[10px] px-2 py-0.2 rounded-full font-bold bg-lavender-200 text-mocha-900 border border-lavender-300">
                                    System Default
                                  </span>
                                ) : (
                                  <span className="text-[10px] px-2 py-0.2 rounded-full font-bold bg-platinum-200 text-mocha-800 border border-platinum-300">
                                    Custom
                                  </span>
                                )}
                                {isDeactivated ? (
                                  <span className="text-[10px] px-2 py-0.2 rounded-full font-bold bg-red-100 text-red-800 border border-red-200">
                                    Deactivated
                                  </span>
                                ) : p.associated_action && p.associated_action !== 'none' ? (
                                  <span className="text-[10px] px-2 py-0.2 rounded-full font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    Action: {p.associated_action.replace(/_/g, ' ')}
                                  </span>
                                ) : !isSystem ? (
                                  <span className="text-[10px] px-2 py-0.2 rounded-full font-medium bg-amber-50 text-amber-900 border border-amber-200">
                                    Not connected to application action
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-secondary-grey text-[11px] leading-relaxed">
                                {permDesc}
                              </div>
                              {isDeactivated && (
                                <div className="text-[10px] text-red-600 font-semibold mt-1">
                                  * Deactivated by Administrator. Re-activate this permission to enable assignment.
                                </div>
                              )}
                            </div>
                          </label>

                          {/* Custom Permission Management Actions (Edit / Deactivate) */}
                          {!isSystem && (
                            <div className="flex items-center space-x-1 shrink-0 ml-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditPermission(p);
                                }}
                                className="p-1.5 hover:bg-platinum-200 text-mocha-700 rounded-lg text-[11px] font-semibold transition"
                                title="Edit permission details"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePermissionStatus(p);
                                }}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                                  p.is_active === 1
                                    ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                                }`}
                                title={p.is_active === 1 ? 'Deactivate permission' : 'Activate permission'}
                              >
                                {p.is_active === 1 ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-platinum-100 p-4 border-t border-platinum-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setFacultyPermissionsModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-charcoal hover:bg-platinum-200 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveFacultyPermissions(facultyPermissionsModal.faculty.id, facultyPermissionsModal.perms)}
                  className="px-5 py-2 text-xs font-bold bg-mocha-500 hover:bg-mocha-600 text-white rounded-lg transition shadow-xs"
                >
                  Save Permissions
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: Create New Permission */}
      {newPermissionModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden my-8">
            <div className="bg-mocha-600 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-bold border border-white/20">
                  <Plus className="w-5 h-5 text-lavender-200" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white">Create New Faculty Permission</h3>
                  <p className="text-xs text-platinum-200">Define a new authorization rule for faculty coordinators</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewPermissionModalOpen(false);
                  setNewPermissionError('');
                }}
                className="text-platinum-200 hover:text-white text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePermission} className="p-6 space-y-4 text-xs">
              {newPermissionError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="font-medium">{newPermissionError}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-charcoal mb-1">
                  Permission Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newPermissionForm.name}
                  onChange={(e) => {
                    setNewPermissionForm({ ...newPermissionForm, name: e.target.value });
                    if (newPermissionError) setNewPermissionError('');
                  }}
                  placeholder="e.g. Verify Research Proposals"
                  className="w-full p-2.5 bg-platinum-50 rounded-xl border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-medium"
                />
                <span className="text-[11px] text-secondary-grey mt-0.5 block">
                  Must be unique. A clean system key will be generated automatically.
                </span>
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">
                  Permission Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={newPermissionForm.description}
                  onChange={(e) => {
                    setNewPermissionForm({ ...newPermissionForm, description: e.target.value });
                    if (newPermissionError) setNewPermissionError('');
                  }}
                  placeholder="Describe the exact scope, privileges, and boundaries granted by this permission..."
                  className="w-full p-2.5 bg-platinum-50 rounded-xl border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-medium leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">
                  Associated Application Action (Backend Capability)
                </label>
                <select
                  value={newPermissionForm.associated_action}
                  onChange={(e) => setNewPermissionForm({ ...newPermissionForm, associated_action: e.target.value })}
                  className="w-full p-2.5 bg-platinum-50 rounded-xl border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-medium"
                >
                  <option value="none">None (Custom Permission - Not Connected to Application Action)</option>
                  <option value="approve_student_records">Approve Student Records (Verification & Eligibility)</option>
                  <option value="approve_alumni_records">Approve Alumni Records (Alumni Mentor Approvals)</option>
                  <option value="report_record_errors">Report Record Errors (Data Inconsistency Reports)</option>
                  <option value="view_department_reports">View Department Reports (Statistics & Insights)</option>
                  <option value="export_department_reports">Export Department Reports (PDF/Excel/CSV Exports)</option>
                  <option value="manage_department_workflows">Manage Department Workflows (Workflows & Change Reviews)</option>
                  <option value="match_students_mentors">Match Students & Mentors (Cohort Pairing)</option>
                  <option value="launch_mentoring_rounds">Launch Mentoring Rounds (Cycle Scheduling)</option>
                  <option value="view_department_records">View Department Records (Roster Browsing)</option>
                  <option value="track_verification_status">Track Verification Status (Completeness Auditing)</option>
                </select>
                <p className="text-[11px] text-secondary-grey mt-1 leading-relaxed">
                  Connect this permission to an existing backend application capability, or leave as custom for administrative categorization.
                </p>
              </div>

              <div className="bg-platinum-100 p-4 -mx-6 -mb-6 mt-6 border-t border-platinum-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewPermissionModalOpen(false);
                    setNewPermissionError('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-charcoal hover:bg-platinum-200 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newPermissionSaving}
                  className="px-5 py-2 text-xs font-bold bg-mocha-600 hover:bg-mocha-700 text-white rounded-lg transition shadow-xs disabled:opacity-50 flex items-center space-x-1.5"
                >
                  {newPermissionSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Permission</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Permission */}
      {editPermissionModalOpen && editingPermission && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden my-8">
            <div className="bg-mocha-600 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-bold border border-white/20">
                  <Sliders className="w-5 h-5 text-lavender-200" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white">Edit Faculty Permission</h3>
                  <p className="text-xs text-platinum-200">
                    {editingPermission.is_system === 1 ? 'Predefined System Permission' : 'Custom Authorization Permission'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditPermissionModalOpen(false);
                  setEditingPermission(null);
                  setEditPermissionError('');
                }}
                className="text-platinum-200 hover:text-white text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdatePermission} className="p-6 space-y-4 text-xs">
              {editPermissionError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="font-medium">{editPermissionError}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-charcoal mb-1">
                  Permission Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={editingPermission.is_system === 1}
                  value={editPermissionForm.name}
                  onChange={(e) => {
                    setEditPermissionForm({ ...editPermissionForm, name: e.target.value });
                    if (editPermissionError) setEditPermissionError('');
                  }}
                  className={`w-full p-2.5 rounded-xl border text-charcoal font-medium ${
                    editingPermission.is_system === 1 
                      ? 'bg-platinum-200 border-platinum-300 cursor-not-allowed opacity-80' 
                      : 'bg-platinum-50 border-platinum-300 focus:outline-none focus:border-mocha-500'
                  }`}
                />
                {editingPermission.is_system === 1 && (
                  <span className="text-[11px] text-secondary-grey mt-0.5 block">
                    Predefined system permissions cannot be renamed to protect institutional workflows.
                  </span>
                )}
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">
                  Permission Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={editPermissionForm.description}
                  onChange={(e) => {
                    setEditPermissionForm({ ...editPermissionForm, description: e.target.value });
                    if (editPermissionError) setEditPermissionError('');
                  }}
                  className="w-full p-2.5 bg-platinum-50 rounded-xl border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-medium leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">
                  Associated Application Action
                </label>
                <select
                  disabled={editingPermission.is_system === 1}
                  value={editPermissionForm.associated_action}
                  onChange={(e) => setEditPermissionForm({ ...editPermissionForm, associated_action: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border text-charcoal font-medium ${
                    editingPermission.is_system === 1
                      ? 'bg-platinum-200 border-platinum-300 cursor-not-allowed opacity-80'
                      : 'bg-platinum-50 border-platinum-300 focus:outline-none focus:border-mocha-500'
                  }`}
                >
                  <option value="none">None (Custom Permission - Not Connected to Application Action)</option>
                  <option value="approve_student_records">Approve Student Records (Verification & Eligibility)</option>
                  <option value="approve_alumni_records">Approve Alumni Records (Alumni Mentor Approvals)</option>
                  <option value="report_record_errors">Report Record Errors (Data Inconsistency Reports)</option>
                  <option value="view_department_reports">View Department Reports (Statistics & Insights)</option>
                  <option value="export_department_reports">Export Department Reports (PDF/Excel/CSV Exports)</option>
                  <option value="manage_department_workflows">Manage Department Workflows (Workflows & Change Reviews)</option>
                  <option value="match_students_mentors">Match Students & Mentors (Cohort Pairing)</option>
                  <option value="launch_mentoring_rounds">Launch Mentoring Rounds (Cycle Scheduling)</option>
                  <option value="view_department_records">View Department Records (Roster Browsing)</option>
                  <option value="track_verification_status">Track Verification Status (Completeness Auditing)</option>
                </select>
              </div>

              {editingPermission.is_system !== 1 && (
                <div>
                  <label className="block font-bold text-charcoal mb-1">Permission Status</label>
                  <div className="flex items-center space-x-3 mt-1">
                    <button
                      type="button"
                      onClick={() => setEditPermissionForm({ ...editPermissionForm, is_active: 1 })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                        editPermissionForm.is_active === 1
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-platinum-200 text-secondary-grey hover:bg-platinum-300'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Active</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditPermissionForm({ ...editPermissionForm, is_active: 0 })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                        editPermissionForm.is_active === 0
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-platinum-200 text-secondary-grey hover:bg-platinum-300'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Deactivated</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-secondary-grey mt-1">
                    When deactivated, this permission immediately stops granting access to faculty coordinators.
                  </p>
                </div>
              )}

              <div className="bg-platinum-100 p-4 -mx-6 -mb-6 mt-6 border-t border-platinum-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditPermissionModalOpen(false);
                    setEditingPermission(null);
                    setEditPermissionError('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-charcoal hover:bg-platinum-200 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editPermissionSaving}
                  className="px-5 py-2 text-xs font-bold bg-mocha-600 hover:bg-mocha-700 text-white rounded-lg transition shadow-xs disabled:opacity-50 flex items-center space-x-1.5"
                >
                  {editPermissionSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Faculty Department Reassignment */}
      {facultyDeptModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-600 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Reassign Academic Department</h3>
              <button onClick={() => setFacultyDeptModal(null)} className="text-platinum-200 hover:text-white">✕</button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <span className="text-secondary-grey block">Faculty Coordinator:</span>
                <span className="font-bold text-charcoal text-sm">{facultyDeptModal.faculty.name}</span>
                <div className="text-[11px] text-mutedGrey">Current Department: {facultyDeptModal.faculty.department}</div>
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">Select New Department Assignment:</label>
                <select
                  value={facultyDeptModal.newDept}
                  onChange={(e) => setFacultyDeptModal({ ...facultyDeptModal, newDept: e.target.value })}
                  className="w-full p-2.5 bg-platinum-50 rounded-lg border border-platinum-300 font-semibold text-charcoal focus:outline-none focus:border-mocha-500"
                >
                  {departmentsList.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <p className="text-[11px] text-secondary-grey leading-relaxed bg-platinum-100 p-3 rounded-lg border border-platinum-200">
                Reassigning department immediately isolates this faculty coordinator's portal access to the students, mentors, and reports of the newly assigned department.
              </p>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  onClick={() => setFacultyDeptModal(null)}
                  className="px-3 py-1.5 text-xs text-secondary-grey hover:bg-platinum-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleUpdateFacultyDept(facultyDeptModal.faculty.id, facultyDeptModal.newDept)}
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-lg transition shadow-xs"
                >
                  Confirm Reassignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2.5: Faculty Password Management */}
      {facultyPasswordModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-600 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Set / Reset Faculty Password</h3>
              <button onClick={() => setFacultyPasswordModal(null)} className="text-platinum-200 hover:text-white">✕</button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <span className="text-secondary-grey block">Faculty Member:</span>
                <span className="font-bold text-charcoal text-sm">{facultyPasswordModal.faculty.name}</span>
                <div className="text-[11px] text-mutedGrey">
                  Email: {facultyPasswordModal.faculty.college_email} • ID: {facultyPasswordModal.faculty.employee_id}
                </div>
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">New Secure Password:</label>
                <input
                  type="text"
                  value={facultyPasswordModal.newPassword}
                  onChange={(e) => setFacultyPasswordModal({ ...facultyPasswordModal, newPassword: e.target.value })}
                  placeholder="Mentoring@2024"
                  className="w-full p-2.5 bg-platinum-50 rounded-lg border border-platinum-300 font-mono text-charcoal focus:outline-none focus:border-mocha-500"
                />
                <span className="text-[10px] text-mutedGrey mt-1 block">
                  Default demo password is <code className="bg-platinum-200 px-1 py-0.5 rounded">Mentoring@2024</code>. Minimum 8 characters.
                </span>
              </div>

              <p className="text-[11px] text-secondary-grey leading-relaxed bg-platinum-100 p-3 rounded-lg border border-platinum-200">
                The password will be securely salted and hashed using bcrypt before being updated in the database.
              </p>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  onClick={() => setFacultyPasswordModal(null)}
                  className="px-3 py-1.5 text-xs text-secondary-grey hover:bg-platinum-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleResetFacultyPassword(facultyPasswordModal.faculty.id, facultyPasswordModal.newPassword)}
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-lg transition shadow-xs"
                >
                  Save New Password
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Mentor Capacity Reduction Warning & Confirmation */}
      {capacityWarningModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-amber-600 text-white p-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-white" />
                <h3 className="font-bold text-sm">Capacity Reduction Confirmation</h3>
              </div>
              <button onClick={() => setCapacityWarningModal(null)} className="text-white hover:text-amber-200">✕</button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="leading-relaxed text-charcoal">
                You are lowering the default mentor capacity to <strong>{capacityWarningModal.capacity} mentee(s)</strong> per mentor.
                This will affect <strong>{capacityWarningModal.affectedMentors?.length || 0} active mentor(s)</strong> whose currently assigned mentees exceed this new limit:
              </p>

              <div className="max-h-48 overflow-y-auto bg-amber-50 p-3 rounded-xl border border-amber-200 space-y-2">
                {capacityWarningModal.affectedMentors?.map(m => (
                  <div key={m.id} className="text-[11px] flex items-center justify-between border-b border-amber-200/60 pb-1">
                    <div>
                      <span className="font-bold text-charcoal">{m.name}</span>
                      <span className="text-secondary-grey"> ({m.department} • {m.company})</span>
                    </div>
                    <span className="font-mono font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded text-[10px]">
                      {m.active_mentees} / {capacityWarningModal.capacity} mentees
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200 text-[11px] text-secondary-grey space-y-1">
                <div className="font-bold text-charcoal">Impact on Existing Relationships:</div>
                <p>
                  • <strong>No existing student assignments will be deleted, cancelled, or broken.</strong><br />
                  • Affected mentors will simply be temporarily blocked from receiving new mentorship requests until their active count drops below {capacityWarningModal.capacity}.
                </p>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  onClick={() => setCapacityWarningModal(null)}
                  className="px-3.5 py-1.5 text-xs text-secondary-grey hover:bg-platinum-100 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleSaveCapacity(capacityWarningModal.capacity, true)}
                  className="px-4 py-1.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition shadow-xs"
                >
                  Confirm & Apply Reduction
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Admin Institutional Report Preview Modal */}
      {reportPreviewOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-platinum-300 overflow-hidden my-8">
            <div className="bg-mocha-600 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-bold border border-white/20">
                  <FileText className="w-5 h-5 text-lavender-200" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white">Official Institutional Report Preview</h3>
                  <p className="text-xs text-platinum-200">
                    {reportMode === 'overall' ? 'Overall College Mentoring Program Summary' : `Department Report — ${selectedReportDept}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReportPreviewOpen(false)}
                className="text-platinum-200 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6 text-xs bg-platinum-50">
              <div className="bg-white p-6 rounded-xl border border-platinum-300 text-center space-y-1 shadow-2xs">
                <div className="font-serif text-lg font-bold text-mocha-900 tracking-wide">
                  G. PULLA REDDY ENGINEERING COLLEGE (AUTONOMOUS), KURNOOL
                </div>
                <div className="text-[11px] text-secondary-grey uppercase tracking-widest font-semibold">
                  Accredited by NBA & NAAC with 'A+' Grade • Affiliated to JNTUA
                </div>
                <div className="text-xs font-bold text-charcoal pt-2">
                  ALUMNI MENTORING PROGRAM — {reportMode === 'overall' ? 'COLLEGE-WIDE COMPREHENSIVE REPORT' : `DEPARTMENT REPORT (${selectedReportDept.toUpperCase()})`}
                </div>
                <div className="text-[10px] text-mutedGrey">
                  Generated on: {new Date().toLocaleString()} • Authorized Administrative Copy
                </div>
              </div>

              {reportMode === 'overall' && overallReportData && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Total Students</div>
                      <div className="text-xl font-bold text-mocha-600">{overallReportData.institutionOverview?.totalStudents || 0}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Assigned Mentees</div>
                      <div className="text-xl font-bold text-emerald-700">{overallReportData.mentoringStatistics?.studentsWithMentor || 0}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Active Mentors</div>
                      <div className="text-xl font-bold text-mocha-600">{overallReportData.institutionOverview?.totalMentors || 0}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Available Slots</div>
                      <div className="text-xl font-bold text-amber-600">{overallReportData.mentoringStatistics?.availableMentorCapacity || 0}</div>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-platinum-300 space-y-2">
                    <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">Departmental Metrics Summary</h4>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-2 font-bold">Department</th>
                          <th className="p-2 font-bold text-center">Students</th>
                          <th className="p-2 font-bold text-center">Matched</th>
                          <th className="p-2 font-bold text-center">Mentors</th>
                          <th className="p-2 font-bold text-center">Faculty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {overallReportData.departmentComparison?.map(d => (
                          <tr key={d.department}>
                            <td className="p-2 font-medium text-charcoal">{d.department}</td>
                            <td className="p-2 text-center">{d.studentCount}</td>
                            <td className="p-2 text-center text-emerald-700 font-bold">{d.assignedMentorships}</td>
                            <td className="p-2 text-center">{d.mentorCount}</td>
                            <td className="p-2 text-center">{d.facultyCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {reportMode === 'department' && deptReportData && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Dept Students</div>
                      <div className="text-xl font-bold text-mocha-600">{deptReportData.summary?.totalStudents || 0}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Dept Mentors</div>
                      <div className="text-xl font-bold text-emerald-700">{deptReportData.summary?.totalMentors || 0}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Assigned Mentees</div>
                      <div className="text-xl font-bold text-mocha-600">{deptReportData.summary?.studentsWithMentor || 0}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-platinum-200 text-center">
                      <div className="text-[10px] text-secondary-grey uppercase font-bold">Available Slots</div>
                      <div className="text-xl font-bold text-charcoal">{deptReportData.summary?.availableSlots || 0}</div>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-platinum-300 space-y-2">
                    <h4 className="font-bold text-xs text-charcoal uppercase tracking-wider">Department Student Roster ({deptReportData.students.length})</h4>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                          <th className="p-2 font-bold">Roll / ID</th>
                          <th className="p-2 font-bold">Student Name</th>
                          <th className="p-2 font-bold">Year</th>
                          <th className="p-2 font-bold">Assigned Mentor</th>
                          <th className="p-2 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-platinum-200">
                        {deptReportData.students.slice(0, 10).map(s => (
                          <tr key={s.id}>
                            <td className="p-2 font-mono text-mutedGrey">{s.student_id || '-'}</td>
                            <td className="p-2 font-semibold text-charcoal">{s.name}</td>
                            <td className="p-2">{s.academic_year}</td>
                            <td className="p-2 font-medium text-mocha-700">{s.mentor_name || 'Unassigned'}</td>
                            <td className="p-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                s.mentor_name ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}>
                                {s.mentor_name ? 'ASSIGNED' : 'UNASSIGNED'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-platinum-100 p-4 border-t border-platinum-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleExportAdminReport('pdf')}
                  className="px-3 py-1.5 bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => handleExportAdminReport('excel')}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Excel</span>
                </button>
                <button
                  onClick={() => handleExportAdminReport('csv')}
                  className="px-3 py-1.5 bg-charcoal hover:bg-black text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>

              <button
                onClick={() => setReportPreviewOpen(false)}
                className="px-4 py-1.5 text-xs text-charcoal hover:bg-platinum-200 rounded-lg font-semibold transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4B: Full Student Directory Preview Modal */}
      {studentDirPreviewModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full border border-platinum-300 overflow-hidden my-8">
            <div className="bg-mocha-600 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-bold border border-white/20">
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-[10px] tracking-wider uppercase text-lavender-200 font-semibold">
                    G. Pulla Reddy Engineering College (Autonomous)
                  </div>
                  <h3 className="font-bold text-base text-white">
                    Official Student Directory Roster Preview
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-platinum-200">
                    <span>Department: <strong>{studentDirDeptFilter === 'all' ? 'All Departments' : studentDirDeptFilter}</strong></span>
                    <span>•</span>
                    <span>Status: <strong>{studentDirStatusFilter.toUpperCase()}</strong></span>
                    <span>•</span>
                    <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] font-bold text-white">
                      {studentDirList.length} matching students
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setStudentDirPreviewModal(false)}
                className="text-platinum-200 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {studentDirList.length === 0 ? (
                <div className="text-center py-12 text-secondary-grey text-xs">
                  No students found matching the selected filters.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                      <th className="p-2.5 font-bold">Student ID</th>
                      <th className="p-2.5 font-bold">Student Name</th>
                      <th className="p-2.5 font-bold">Department</th>
                      <th className="p-2.5 font-bold">Year</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-platinum-200">
                    {studentDirList.map((s, idx) => (
                      <tr key={s.id || idx} className="hover:bg-platinum-50">
                        <td className="p-2.5 font-mono text-mutedGrey">{s.student_id || s.roll_number || s.id || '-'}</td>
                        <td className="p-2.5 font-semibold text-charcoal">{s.name}</td>
                        <td className="p-2.5 text-secondary-grey">{s.department || '-'}</td>
                        <td className="p-2.5 text-secondary-grey">{s.academic_year || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-platinum-100 p-4 border-t border-platinum-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleExportStudentDirectory('pdf')}
                  disabled={exportLoading}
                  className="px-3 py-1.5 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => handleExportStudentDirectory('excel')}
                  disabled={exportLoading}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Excel (.xlsx)</span>
                </button>
                <button
                  onClick={() => handleExportStudentDirectory('csv')}
                  disabled={exportLoading}
                  className="px-3 py-1.5 bg-charcoal hover:bg-black disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>

              <button
                onClick={() => setStudentDirPreviewModal(false)}
                className="px-4 py-1.5 text-xs text-charcoal hover:bg-platinum-200 rounded-lg font-semibold transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4C: Full Alumni Directory Preview Modal */}
      {alumniDirPreviewModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full border border-platinum-300 overflow-hidden my-8">
            <div className="bg-mocha-600 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 font-bold border border-white/20">
                  <Briefcase className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-[10px] tracking-wider uppercase text-lavender-200 font-semibold">
                    G. Pulla Reddy Engineering College (Autonomous)
                  </div>
                  <h3 className="font-bold text-base text-white">
                    Official Alumni Mentors Directory Roster Preview
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-platinum-200">
                    <span>Department: <strong>{alumniDirDeptFilter === 'all' ? 'All Departments' : alumniDirDeptFilter}</strong></span>
                    <span>•</span>
                    <span>Status: <strong>{alumniDirApprovalFilter.toUpperCase()}</strong></span>
                    <span>•</span>
                    <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] font-bold text-white">
                      {alumniDirList.length} registered mentors
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setAlumniDirPreviewModal(false)}
                className="text-platinum-200 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {alumniDirList.length === 0 ? (
                <div className="text-center py-12 text-secondary-grey text-xs">
                  No alumni mentors found matching the selected filters.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-platinum-100 text-charcoal border-b border-platinum-300">
                      <th className="p-2.5 font-bold">Alumni ID</th>
                      <th className="p-2.5 font-bold">Mentor Name</th>
                      <th className="p-2.5 font-bold">Department</th>
                      <th className="p-2.5 font-bold">Batch / Exp</th>
                      <th className="p-2.5 font-bold">Capacity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-platinum-200">
                    {alumniDirList.map((m, idx) => (
                      <tr key={m.id || idx} className="hover:bg-platinum-50">
                        <td className="p-2.5 font-mono text-mutedGrey">{m.alumni_id || m.id || '-'}</td>
                        <td className="p-2.5 font-semibold text-charcoal">{m.name}</td>
                        <td className="p-2.5 text-secondary-grey">{m.department || '-'}</td>
                        <td className="p-2.5 text-secondary-grey">
                          {m.batch_exp || (m.graduation_year ? `${m.graduation_year} / ${m.years_of_experience ? m.years_of_experience + ' yrs' : 'N/A'}` : 'N/A')}
                        </td>
                        <td className="p-2.5 font-bold text-emerald-700">
                          {m.capacity || `${m.active_mentees || 0} / ${m.max_capacity || m.max_mentees || 3}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-platinum-100 p-4 border-t border-platinum-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleExportAlumniDirectory('pdf')}
                  disabled={exportLoading}
                  className="px-3 py-1.5 bg-mocha-500 hover:bg-mocha-600 disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => handleExportAlumniDirectory('excel')}
                  disabled={exportLoading}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Excel (.xlsx)</span>
                </button>
                <button
                  onClick={() => handleExportAlumniDirectory('csv')}
                  disabled={exportLoading}
                  className="px-3 py-1.5 bg-charcoal hover:bg-black disabled:opacity-50 text-white font-bold rounded-lg text-xs shadow-xs transition flex items-center space-x-1"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>

              <button
                onClick={() => setAlumniDirPreviewModal(false)}
                className="px-4 py-1.5 text-xs text-charcoal hover:bg-platinum-200 rounded-lg font-semibold transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Resolve Error Report */}
      {resolveErrorModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-platinum-300 overflow-hidden">
            <div className="bg-mocha-600 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Resolve Reported Data Discrepancy</h3>
              <button onClick={() => setResolveErrorModal(null)} className="text-platinum-200 hover:text-white">✕</button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="bg-platinum-100 p-3 rounded-lg border border-platinum-200 space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-charcoal">{resolveErrorModal.report.issue_category}</span>
                  <span className="text-[10px] text-mutedGrey uppercase">{resolveErrorModal.report.department}</span>
                </div>
                <p className="text-secondary-grey text-[11px]">{resolveErrorModal.report.description}</p>
                <div className="text-[10px] text-mutedGrey pt-1">
                  Reported by: {resolveErrorModal.report.reporter_name || 'Faculty Member'} on {new Date(resolveErrorModal.report.created_at).toLocaleDateString()}
                </div>
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">Update Status:</label>
                <select
                  value={resolveErrorModal.status}
                  onChange={(e) => setResolveErrorModal({ ...resolveErrorModal, status: e.target.value })}
                  className="w-full p-2 bg-white rounded-lg border border-platinum-300 font-semibold text-charcoal focus:outline-none focus:border-mocha-500"
                >
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed (No Action Required)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-charcoal mb-1">Administrative Resolution Notes:</label>
                <textarea
                  rows={3}
                  placeholder="Document actions taken or correction verification..."
                  value={resolveErrorModal.notes || ''}
                  onChange={(e) => setResolveErrorModal({ ...resolveErrorModal, notes: e.target.value })}
                  className="w-full p-2.5 bg-platinum-50 rounded-lg border border-platinum-300 text-charcoal focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-platinum-200">
                <button
                  onClick={() => setResolveErrorModal(null)}
                  className="px-3 py-1.5 text-xs text-secondary-grey hover:bg-platinum-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleResolveError(resolveErrorModal.report.id, resolveErrorModal.status, resolveErrorModal.notes)}
                  className="px-4 py-1.5 text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-lg transition shadow-xs"
                >
                  Save Resolution
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
