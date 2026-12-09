import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { Briefcase, ArrowRight, AlertCircle, Clock, ShieldCheck } from 'lucide-react';

export default function RegisterMentor() {
  const { registerMentor } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    personal_email: '',
    professional_email: '',
    phone: '',
    graduation_year: '2018',
    department: 'Computer Science & Engineering',
    alumni_id: '',
    preferred_student_department: 'Computer Science & Engineering',
    preferred_student_year: '3rd Year, 4th Year',
    preferred_language: 'English',
    preferred_meeting_mode: 'Hybrid',
    availability_schedule: 'Saturdays 10:00 AM - 1:00 PM',
    meeting_link: '',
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

    // Validate phone number format (at least 10 digits)
    const cleanedPhone = formData.phone ? formData.phone.replace(/[\s\-\(\)\+]/g, '') : '';
    if (!formData.phone || cleanedPhone.length < 10) {
      setErrorMessage('Please provide a valid contact phone number (at least 10 digits).');
      return;
    }

    // Validate personal email format (Mandatory)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.personal_email || !formData.personal_email.trim()) {
      setErrorMessage('Personal email address is mandatory for alumni mentors. Notifications will be sent here.');
      return;
    }
    if (!emailRegex.test(formData.personal_email.trim())) {
      setErrorMessage('Please provide a valid personal email format.');
      return;
    }

    // Validate professional email format if entered (Optional)
    if (formData.professional_email && formData.professional_email.trim()) {
      if (!emailRegex.test(formData.professional_email.trim())) {
        setErrorMessage('Please provide a valid professional email format.');
        return;
      }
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
      setErrorMessage('You must accept the mentor responsibilities and privacy policy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const submissionData = {
        ...formData,
        email: formData.personal_email.trim().toLowerCase(),
        personal_email: formData.personal_email.trim().toLowerCase(),
        professional_email: formData.professional_email ? formData.professional_email.trim().toLowerCase() : ''
      };
      await registerMentor(submissionData);
      navigate('/portal/mentor');
    } catch (err) {
      setErrorMessage(err.message || 'Mentor registration failed.');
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
              Alumni Roster Application
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Apply as an Alumni Mentor
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Guide 2–3 undergraduates in your discipline. Profiles undergo administrator verification before active assignment.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <Briefcase className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        {/* Notice of Administrative Review */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start space-x-3">
          <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            <strong>Note on Verification:</strong> To safeguard program quality, new alumni registrations are reviewed and verified by the Program Administrator prior to receiving active student pairings. You can log in immediately after registration to review your pending status and customize your availability schedule.
          </p>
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
            
            {/* Section 1: Academic Credentials */}
            <div>
              <h3 className="font-bold text-sm text-charcoal uppercase tracking-wider mb-3 border-b border-platinum-200 pb-2">
                1. Alumni & Educational Background
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Vikramaditya Rao"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Personal Email Address *</label>
                  <input
                    type="email"
                    required
                    value={formData.personal_email}
                    onChange={(e) => setFormData({ ...formData, personal_email: e.target.value, email: e.target.value })}
                    placeholder="vikram.personal@gmail.com"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                  <p className="text-[10px] text-mocha-700 mt-1">
                    Student mentor requests and notification emails will be sent directly to this personal inbox.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Professional / Work Email <span className="text-secondary-grey font-normal">(optional)</span>
                  </label>
                  <input
                    type="email"
                    value={formData.professional_email}
                    onChange={(e) => setFormData({ ...formData, professional_email: e.target.value })}
                    placeholder="vikram.rao@company.com"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                  <p className="text-[10px] text-secondary-grey mt-1">
                    Optional company or corporate email address for verification and alumni records.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Contact Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98490 00000"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Graduation Year from College *</label>
                  <input
                    type="number"
                    required
                    min="1980"
                    max="2026"
                    value={formData.graduation_year}
                    onChange={(e) => setFormData({ ...formData, graduation_year: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Department / Discipline *</label>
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
                  <label className="block text-xs font-semibold text-charcoal mb-1">Alumni ID Number (if known)</label>
                  <input
                    type="text"
                    value={formData.alumni_id}
                    onChange={(e) => setFormData({ ...formData, alumni_id: e.target.value })}
                    placeholder="e.g. ALM-2018-099"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Mentoring Preferences & Availability */}
            <div>
              <h3 className="font-bold text-sm text-charcoal uppercase tracking-wider mb-3 border-b border-platinum-200 pb-2">
                2. Mentoring Availability & Preferences
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Student Department</label>
                  <select
                    value={formData.preferred_student_department}
                    onChange={(e) => setFormData({ ...formData, preferred_student_department: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="All Departments">Open to All Departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Preferred Meeting Mode</label>
                  <select
                    value={formData.preferred_meeting_mode}
                    onChange={(e) => setFormData({ ...formData, preferred_meeting_mode: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="Hybrid">Hybrid (Online + Campus visits)</option>
                    <option value="Online">Online Video Only</option>
                    <option value="In-Person">In-Person on Campus</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Typical Availability Schedule</label>
                  <input
                    type="text"
                    value={formData.availability_schedule}
                    onChange={(e) => setFormData({ ...formData, availability_schedule: e.target.value })}
                    placeholder="e.g. Saturdays 10:00 AM - 1:00 PM"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">Default Virtual Room Link (Optional)</label>
                  <input
                    type="url"
                    value={formData.meeting_link}
                    onChange={(e) => setFormData({ ...formData, meeting_link: e.target.value })}
                    placeholder="https://meet.google.com/xyz-abc"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Password & Consent */}
            <div>
              <h3 className="font-bold text-sm text-charcoal uppercase tracking-wider mb-3 border-b border-platinum-200 pb-2">
                3. Password & Mentor Commitment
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
                    I pledge to uphold respectful and supportive mentoring standards. I understand that my profile will be reviewed by the Program Administrator before students are matched.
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
                <span>{isSubmitting ? 'Submitting Application...' : 'Submit Mentor Application'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}
