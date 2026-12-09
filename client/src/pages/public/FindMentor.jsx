import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { 
  Search, Filter, Briefcase, GraduationCap, MapPin, Calendar, 
  CheckCircle2, Lock, ArrowRight, Clock, Send, X, AlertCircle 
} from 'lucide-react';

export default function FindMentor() {
  const { user, token } = useAuth();
  const [mentors, setMentors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [loading, setLoading] = useState(true);

  // Student match requests state
  const [studentRequests, setStudentRequests] = useState([]);
  const [hasActiveAssignment, setHasActiveAssignment] = useState(false);
  const [activeMentorId, setActiveMentorId] = useState(null);

  // Match Request Modal state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [selectedMentorForRequest, setSelectedMentorForRequest] = useState(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [successBanner, setSuccessBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  useEffect(() => {
    fetchMentors();
  }, [selectedDept]);

  useEffect(() => {
    if (user && user.role === 'student' && token) {
      fetchStudentRequests();
    }
  }, [user, token]);

  const fetchMentors = async () => {
    setLoading(true);
    try {
      let url = apiUrl('/api/public/mentors?');
      if (selectedDept !== 'all') url += `department=${encodeURIComponent(selectedDept)}&`;
      const res = await fetch(url);
      const data = await res.json();
      setMentors(data.mentors || []);
    } catch (err) {
      console.error('Failed to load mentors:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentRequests = async () => {
    try {
      const res = await fetch(apiUrl('/api/student/dashboard'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStudentRequests(data.matchRequests || []);
        if (data.assignedMentor) {
          setHasActiveAssignment(true);
          setActiveMentorId(data.assignedMentor.mentor_id);
        } else {
          setHasActiveAssignment(false);
          setActiveMentorId(null);
        }
      }
    } catch (err) {
      console.error('Failed to fetch student requests:', err);
    }
  };

  const openRequestModal = (mentor) => {
    setErrorBanner('');
    if (user && user.role === 'student' && user.profile?.verification_status !== 'Verified') {
      setErrorBanner(`Cannot submit match request: Your student account verification status is "${user.profile?.verification_status || 'Pending'}". Mentorship match requests can only be submitted after your enrollment is verified by departmental faculty.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setSelectedMentorForRequest(mentor);
    setRequestMessage(`Hello ${mentor.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}, I am interested in your guidance regarding career development and technical projects in ${mentor.department}.`);
    setRequestModalOpen(true);
  };

  const handleSendMatchRequest = async (e) => {
    e.preventDefault();
    if (!selectedMentorForRequest) return;
    setSubmittingRequest(true);
    setErrorBanner('');
    setSuccessBanner('');

    try {
      const res = await fetch(apiUrl('/api/student/match-requests'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          mentor_id: selectedMentorForRequest.id,
          message: requestMessage
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit mentorship request.');
      }

      setSuccessBanner('Mentorship request sent successfully! You can track request status in your Student Portal.');
      setRequestModalOpen(false);
      // Refresh requests list so the card immediately reflects Pending status
      fetchStudentRequests();
      fetchMentors();
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setSubmittingRequest(false);
    }
  };

  const filteredMentors = mentors.filter(m => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      m.name.toLowerCase().includes(term) ||
      m.company.toLowerCase().includes(term) ||
      m.job_role.toLowerCase().includes(term) ||
      m.areas_of_expertise.toLowerCase().includes(term)
    );
  });

  const [departments, setDepartments] = useState([
    'Computer Science & Engineering',
    'Data Science & AI',
    'Electronics & Communication',
    'Information Technology',
    'Mechanical Engineering',
    'Civil Engineering',
    'Biotechnology & Bioengineering',
    'Electrical & Electronics'
  ]);

  useEffect(() => {
    fetch(apiUrl('/api/departments'))
      .then(res => res.json())
      .then(data => {
        if (data && data.departments && data.departments.length > 0) {
          setDepartments(data.departments.map(d => d.name));
        }
      })
      .catch(err => console.error('Failed to load departments in FindMentor:', err));
  }, []);

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="bg-white rounded-xl p-6 sm:p-8 border border-platinum-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Verified Alumni Directory
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Find an Alumni Mentor
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Connect with verified graduates guiding students in software engineering, silicon hardware, clean energy, and product strategy.
            </p>
          </div>

          <div className="shrink-0 flex items-center space-x-2">
            {!user ? (
              <Link
                to="/register/student"
                className="text-xs font-semibold bg-lavender-300 hover:bg-lavender-400 text-mocha-900 px-4 py-2.5 rounded-lg transition shadow-xs flex items-center space-x-1.5"
              >
                <span>Register to Connect</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : user.role === 'student' ? (
              <Link
                to="/portal/student"
                className="text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-4 py-2.5 rounded-lg transition shadow-xs flex items-center space-x-1.5"
              >
                <span>Go to My Student Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : null}
          </div>
        </div>

        {/* Global Feedback Banners */}
        {successBanner && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">{successBanner}</span>
            </div>
            <div className="flex items-center space-x-3 shrink-0">
              <Link to="/portal/student" className="underline font-bold text-emerald-900 hover:text-emerald-950">
                View in Student Portal →
              </Link>
              <button onClick={() => setSuccessBanner('')} className="text-emerald-700 hover:text-emerald-950">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {errorBanner && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between shadow-xs">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span className="font-medium">{errorBanner}</span>
            </div>
            <button onClick={() => setErrorBanner('')} className="text-red-700 hover:text-red-950">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="bg-white rounded-xl p-4 border border-platinum-300 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-mutedGrey absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search by name, company, role, or skill..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 focus:ring-1 focus:ring-mocha-500"
            />
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <Filter className="w-4 h-4 text-mocha-600 shrink-0" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full sm:w-64 text-sm bg-platinum-100 border border-platinum-300 rounded-lg px-3 py-2 text-charcoal focus:outline-none focus:border-mocha-500"
            >
              <option value="all">All Academic Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Mentor Cards Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-sm text-secondary-grey">Loading verified mentors...</p>
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center border border-platinum-300">
            <Briefcase className="w-10 h-10 text-mutedGrey mx-auto mb-3" />
            <h3 className="font-bold text-base text-charcoal">No approved mentors found</h3>
            <p className="text-xs text-secondary-grey mt-1">Try adjusting your department filter or search keywords.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMentors.map((m) => (
              <div
                key={m.id}
                className="college-card p-6 border border-platinum-300 flex flex-col justify-between"
              >
                <div>
                  {/* Card Top: Avatar & Approval Badge */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 font-bold text-base border border-lavender-300">
                        {m.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1').charAt(0) || m.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-base text-charcoal leading-tight">
                          {m.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                        </h3>
                        <p className="text-xs font-semibold text-mocha-600 mt-0.5">
                          {m.job_role}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full flex items-center space-x-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Verified</span>
                    </span>
                  </div>

                  {/* Company & Department info */}
                  <div className="space-y-1.5 text-xs text-secondary-grey mb-4 bg-platinum-100 p-3 rounded-lg border border-platinum-200">
                    <div className="flex items-center space-x-2">
                      <Briefcase className="w-3.5 h-3.5 text-mocha-500 shrink-0" />
                      <span className="font-medium text-charcoal">{m.company}</span>
                      <span className="text-platinum-400">•</span>
                      <span>{m.years_of_experience} yrs exp</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <GraduationCap className="w-3.5 h-3.5 text-mocha-500 shrink-0" />
                      <span>{m.department} (Batch '{String(m.graduation_year).slice(-2)})</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Calendar className="w-3.5 h-3.5 text-mocha-500 shrink-0" />
                      <span>{m.availability_schedule || 'Flexible availability'}</span>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="text-xs text-secondary-grey line-clamp-3 leading-relaxed mb-4">
                    {m.bio}
                  </p>

                  {/* Expertise Tags */}
                  <div className="space-y-1.5 mb-4">
                    <span className="text-[10px] uppercase font-bold text-mutedGrey tracking-wider">
                      Core Expertise
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {m.areas_of_expertise.split(',').slice(0, 3).map((tag, i) => (
                        <span
                          key={i}
                          className="text-[11px] bg-lavender-100 text-mocha-900 px-2 py-0.5 rounded-md font-medium border border-lavender-200"
                        >
                          {tag.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Action */}
                <div className="pt-4 border-t border-platinum-200 flex items-center justify-between">
                  <span className="text-[11px] text-mutedGrey flex items-center space-x-1">
                    <Lock className="w-3 h-3" />
                    <span>Private contact protected</span>
                  </span>

                  {/* Dynamic Action Buttons based on User Role & Match Status */}
                  {!user ? (
                    <Link
                      to="/login"
                      className="text-xs bg-lavender-300 hover:bg-lavender-400 text-mocha-900 font-semibold px-3 py-1.5 rounded-lg transition"
                    >
                      Login to Connect →
                    </Link>
                  ) : user.role === 'student' ? (
                    (() => {
                      const isCurrentMentor = activeMentorId === m.id;
                      const pendingReq = studentRequests.find(r => r.mentor_id === m.id && r.status === 'Pending');
                      const acceptedReq = studentRequests.find(r => r.mentor_id === m.id && r.status === 'Accepted');
                      const isFull = (m.active_mentees || 0) >= (m.max_mentees || 3);

                      if (isCurrentMentor || acceptedReq) {
                        return (
                          <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1.5 rounded-lg flex items-center space-x-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Matched Mentor</span>
                          </span>
                        );
                      }

                      if (pendingReq) {
                        return (
                          <span className="text-xs bg-amber-100 text-amber-800 font-semibold px-2.5 py-1.5 rounded-lg flex items-center space-x-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Request Pending</span>
                          </span>
                        );
                      }

                      if (hasActiveAssignment) {
                        return (
                          <span
                            className="text-xs bg-platinum-200 text-secondary-grey font-medium px-2.5 py-1.5 rounded-lg cursor-not-allowed"
                            title="You already have an active mentor assigned."
                          >
                            Already Matched
                          </span>
                        );
                      }

                      if (isFull) {
                        return (
                          <span
                            className="text-xs bg-platinum-200 text-secondary-grey font-medium px-2.5 py-1.5 rounded-lg cursor-not-allowed"
                            title="This mentor currently has reached the maximum capacity of 3 active mentees."
                          >
                            Capacity Full ({m.active_mentees || 0}/{m.max_mentees || 3})
                          </span>
                        );
                      }

                      return (
                        <button
                          onClick={() => openRequestModal(m)}
                          className="text-xs bg-mocha-500 hover:bg-mocha-600 text-white font-semibold px-3 py-1.5 rounded-lg transition shadow-xs flex items-center space-x-1"
                        >
                          <span>Request Match</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      );
                    })()
                  ) : (
                    <Link
                      to={user.role === 'mentor' ? '/portal/mentor' : '/portal/admin'}
                      className="text-xs bg-platinum-200 hover:bg-platinum-300 text-charcoal font-semibold px-3 py-1.5 rounded-lg transition"
                    >
                      View in Portal →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal: Request Mentor Match */}
        {requestModalOpen && selectedMentorForRequest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-platinum-300 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-platinum-200 pb-3">
                <div className="flex items-center space-x-2">
                  <Send className="w-5 h-5 text-mocha-600" />
                  <h3 className="font-bold text-base text-charcoal">Request Mentorship Match</h3>
                </div>
                <button
                  onClick={() => setRequestModalOpen(false)}
                  className="text-mutedGrey hover:text-charcoal p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-platinum-100 p-4 rounded-xl border border-platinum-200 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-charcoal">
                      {selectedMentorForRequest.name.replace(/Demo Mentor \d+ \((.*?)\)/, '$1')}
                    </h4>
                    <p className="text-xs text-mocha-600 font-semibold mt-0.5">
                      {selectedMentorForRequest.job_role} • {selectedMentorForRequest.company}
                    </p>
                  </div>
                  <span className="text-[11px] bg-lavender-200 text-mocha-900 font-bold px-2 py-0.5 rounded shrink-0">
                    Capacity: {selectedMentorForRequest.active_mentees || 0} / {selectedMentorForRequest.max_mentees || 3}
                  </span>
                </div>
                <p className="text-[11px] text-secondary-grey">
                  Department: {selectedMentorForRequest.department} (Batch '{String(selectedMentorForRequest.graduation_year).slice(-2)})
                </p>
              </div>

              <form onSubmit={handleSendMatchRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Introduction & Mentorship Goals (Sent with your request)
                  </label>
                  <textarea
                    rows={4}
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    placeholder="Briefly state your career interests, skills you want to build, and why you would like to be mentored by this alumnus..."
                    className="w-full text-xs p-3 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                  <p className="text-[11px] text-mutedGrey mt-1">
                    Your student profile details (department, academic year, career goals, personal email, and phone) will be shared with the mentor for evaluation.
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-end space-x-3 border-t border-platinum-200">
                  <button
                    type="button"
                    onClick={() => setRequestModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-platinum-300 text-charcoal hover:bg-platinum-100 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingRequest}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-mocha-500 hover:bg-mocha-600 text-white transition flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    {submittingRequest ? (
                      <span>Sending...</span>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Match Request</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
