import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { GraduationCap, ArrowRight, AlertCircle, CheckCircle2, Shield } from 'lucide-react';

export default function RegisterStudent() {
  const { registerStudent } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    personal_email: '',
    student_id: '',
    department: 'Computer Science & Engineering',
    academic_year: '3rd Year',
    section: 'A',
    phone: '',
    career_interests: '',
    skills_to_develop: '',
    mentoring_goals: '',
    preferred_language: 'English',
    preferred_meeting_mode: 'Hybrid',
    password: '',
    confirm_password: '',
    guidelines_accepted: false
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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
          const names = data.departments.map(d => d.name);
          setDepartments(names);
          setFormData(prev => {
            if (!names.includes(prev.department)) {
              return { ...prev, department: names[0] };
            }
            return prev;
          });
        }
      })
      .catch(err => console.error('Failed to load active departments:', err));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Validate personal email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.personal_email || !emailRegex.test(formData.personal_email.trim())) {
      setErrorMessage('Please provide a valid personal email address (e.g. name@gmail.com).');
      return;
    }

    // Validate phone number format (at least 10 digits)
    const cleanedPhone = formData.phone ? formData.phone.replace(/[\s\-\(\)\+]/g, '') : '';
    if (!formData.phone || cleanedPhone.length < 10) {
      setErrorMessage('Please provide a valid contact phone number (at least 10 digits).');
      return;
    }

    if (formData.password !== formData.confirm_password) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (formData.password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (!formData.guidelines_accepted) {
      setErrorMessage('You must accept the program guidelines and privacy policy.');
      return;
    }

    setIsSubmitting(true);
    try {
      await registerStudent(formData);
      navigate('/portal/student');
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        
        {/* Banner */}
        <div className="bg-white rounded-xl p-8 border border-platinum-300 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Student Registration
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Join as a Student Mentee
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Connect with experienced alumni for career advice, technical guidance, and internship mentorship.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <GraduationCap className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        {/* Form Card */}
        <div className="college-card p-6 sm:p-8 border border-platinum-300">
          
          {errorMessage && (
            <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Institutional Verification Notice */}
            <div className="p-3.5 bg-lavender-50 rounded-xl border border-lavender-200 text-xs text-mocha-900 flex items-start space-x-2.5">
              <Shield className="w-4 h-4 text-mocha-600 shrink-0 mt-0.5" />
              <span>
                <strong>Departmental Faculty Verification:</strong> Upon registration, your enrollment details will be submitted for verification by your department faculty coordinator. Once verified, you will be eligible to request and connect with alumni mentors.
              </span>
            </div>

            {/* Section 1: Academic Identity */}
            <div>
              <h3 className="font-bold text-sm text-charcoal uppercase tracking-wider mb-3 border-b border-platinum-200 pb-2">
                1. Academic & Personal Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Ananya Patel"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">College Email Address *</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="ananya.patel@college.edu"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Personal Email Address *</label>
                  <input
                    type="email"
                    required
                    value={formData.personal_email}
                    onChange={(e) => setFormData({ ...formData, personal_email: e.target.value })}
                    placeholder="ananya.personal@gmail.com"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Student ID / Roll Number *</label>
                  <input
                    type="text"
                    required
                    value={formData.student_id}
                    onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                    placeholder="e.g. STU-2023-045"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Contact Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 00000"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Department / Branch *</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Current Academic Year *</label>
                  <select
                    value={formData.academic_year}
                    onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="1st Year">1st Year (Freshman)</option>
                    <option value="2nd Year">2nd Year (Sophomore)</option>
                    <option value="3rd Year">3rd Year (Junior)</option>
                    <option value="4th Year">4th Year (Senior)</option>
                    <option value="Postgraduate (M.Tech/MS)">Postgraduate (M.Tech/MS)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Class Section *</label>
                  <select
                    value={formData.section}
                    onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                    <option value="D">Section D</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Mentoring Ambition */}
            <div>
              <h3 className="font-bold text-sm text-charcoal uppercase tracking-wider mb-3 border-b border-platinum-200 pb-2">
                2. Career Interests & Mentorship Goals
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Primary Career Interests * (e.g. Cloud Architecture, AI/ML, VLSI, Product Management)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.career_interests}
                    onChange={(e) => setFormData({ ...formData, career_interests: e.target.value })}
                    placeholder="e.g. Distributed Systems, Backend Microservices, Cloud Security"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Skills You Wish to Develop *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.skills_to_develop}
                    onChange={(e) => setFormData({ ...formData, skills_to_develop: e.target.value })}
                    placeholder="e.g. System Design, Resume Presentation, Kubernetes, Go"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    What specific guidance or questions do you have for your alumni mentor? *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formData.mentoring_goals}
                    onChange={(e) => setFormData({ ...formData, mentoring_goals: e.target.value })}
                    placeholder="Briefly describe your objectives for the upcoming term..."
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Language</label>
                    <select
                      value={formData.preferred_language}
                      onChange={(e) => setFormData({ ...formData, preferred_language: e.target.value })}
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Regional / Dual">Regional / Bilingual</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Meeting Mode</label>
                    <select
                      value={formData.preferred_meeting_mode}
                      onChange={(e) => setFormData({ ...formData, preferred_meeting_mode: e.target.value })}
                      className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                    >
                      <option value="Hybrid">Hybrid (Online + Campus when available)</option>
                      <option value="Online">Online Video (Google Meet / Teams)</option>
                      <option value="In-Person">In-Person on Campus</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Account Security */}
            <div>
              <h3 className="font-bold text-sm text-charcoal uppercase tracking-wider mb-3 border-b border-platinum-200 pb-2">
                3. Password & Program Terms
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    value={formData.confirm_password}
                    onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                    placeholder="Repeat password"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div className="pt-4">
                <label className="flex items-start space-x-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={formData.guidelines_accepted}
                    onChange={(e) => setFormData({ ...formData, guidelines_accepted: e.target.checked })}
                    className="mt-0.5 rounded text-mocha-600 focus:ring-mocha-500 border-platinum-400"
                  />
                  <span className="text-xs text-secondary-grey leading-tight">
                    I agree to the <Link to="/privacy" className="text-mocha-600 underline font-semibold">Program Guidelines</Link> and <Link to="/privacy" className="text-mocha-600 underline font-semibold">Privacy Policy</Link>. I understand that I will be assigned exactly one primary mentor by the college coordinator.
                  </span>
                </label>
              </div>
            </div>

            {/* Submit */}
            <div className="pt-4 border-t border-platinum-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs text-mutedGrey">
                Already registered? <Link to="/login" className="text-mocha-600 font-semibold hover:underline">Log in here</Link>
              </span>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-6 py-2.5 rounded-lg shadow-sm transition disabled:opacity-50"
              >
                <span>{isSubmitting ? 'Registering Account...' : 'Complete Student Registration'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}
