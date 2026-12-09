import React, { useState } from 'react';
import { Mail, MapPin, Phone, Clock, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiUrl } from '../../config/api';

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Student',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMessage('');
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const res = await fetch(apiUrl('/api/public/contact'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit message.');
      }
      setSuccessMessage(data.message);
      setFormData({
        name: '',
        email: '',
        role: 'Student',
        subject: '',
        message: ''
      });
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Banner */}
        <div className="bg-white rounded-xl p-8 border border-platinum-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Campus Communication
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Contact Program Office
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Have questions regarding mentor eligibility, student pairing status, or session rescheduling? Reach out to our campus coordinators.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <Mail className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Contact Information Panel */}
          <div className="college-card p-6 sm:p-8 border border-platinum-300 space-y-6 lg:col-span-1">
            <h3 className="font-bold text-lg text-charcoal border-b border-platinum-200 pb-3">
              Office Information
            </h3>

            <div className="space-y-4 text-xs text-secondary-grey">
              <div className="flex items-start space-x-3">
                <MapPin className="w-4 h-4 text-mocha-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-charcoal block">Location</span>
                  <span>Center for Career Advancement & Alumni Relations, GPREC Campus, Kurnool</span>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <Mail className="w-4 h-4 text-mocha-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-charcoal block">Official Email</span>
                  <span>mentoring@college.edu</span>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <Phone className="w-4 h-4 text-mocha-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-charcoal block">Telephone</span>
                  <span>(080) 2856-4200 (Ext. 104)</span>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <Clock className="w-4 h-4 text-mocha-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-charcoal block">Working Hours</span>
                  <span>Monday – Friday: 9:00 AM – 5:00 PM<br />Saturday: 9:00 AM – 1:00 PM</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-lavender-50 rounded-lg border border-lavender-200 text-xs text-mocha-900 leading-relaxed">
              <strong>Note for registered users:</strong> Active students and mentors can also initiate direct session inquiries through their individual portal dashboards.
            </div>
          </div>

          {/* Contact Inquiry Form */}
          <div className="college-card p-6 sm:p-8 border border-platinum-300 lg:col-span-2">
            <h3 className="font-bold text-lg text-charcoal mb-4">
              Send an Official Inquiry
            </h3>

            {successMessage && (
              <div className="mb-4 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="mb-4 p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Your Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    College or Personal Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="e.g. rsharma@college.edu"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Your Role / Relationship
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  >
                    <option value="Current Student">Current Student</option>
                    <option value="College Alumnus">College Alumnus</option>
                    <option value="Faculty / Staff">Faculty / Staff</option>
                    <option value="Corporate Partner / Recruiter">Corporate Partner / Recruiter</option>
                    <option value="Prospective Student">Prospective Student</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Inquiry Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="e.g. Mentor Matching Inquiry"
                    className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Message Content *
                </label>
                <textarea
                  rows={4}
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Please describe your question or assistance request in detail..."
                  className="w-full text-xs p-2.5 bg-platinum-100 rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500"
                ></textarea>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center space-x-2 bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Transmitting...' : 'Submit Inquiry'}</span>
                </button>
              </div>
            </form>
          </div>

        </div>

      </div>
    </div>
  );
}
