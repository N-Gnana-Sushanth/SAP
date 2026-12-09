import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { GraduationCap, Mail, Lock, User, Phone, Briefcase, AlertCircle, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';

export default function RegisterFaculty() {
  const navigate = useNavigate();
  const { registerFaculty, refreshUser } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    personal_email: '',
    employee_id: '',
    department: 'Computer Science & Engineering',
    designation: 'Assistant Professor',
    phone: '',
    password: '',
    confirm_password: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [departmentsList, setDepartmentsList] = useState([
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
          setDepartmentsList(names);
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

  const designationsList = [
    'Assistant Professor',
    'Associate Professor',
    'Professor',
    'Professor & Head of Department',
    'Department Mentoring Coordinator',
    'Dean of Student Affairs'
  ];

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      if (registerFaculty) {
        await registerFaculty(formData);
      } else {
        const res = await fetch(apiUrl('/api/auth/register/faculty'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed.');
        sessionStorage.setItem('college_mentoring_token', data.token);
        if (refreshUser) await refreshUser();
      }
      navigate('/portal/faculty');
    } catch (err) {
      setError(err.message || 'An error occurred during registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-2xl mx-auto">
      <div className="bg-white rounded-2xl shadow-xl border border-platinum-300 overflow-hidden">
        
        {/* Header */}
        <div className="bg-mocha-500 text-white p-6 sm:p-8">
          <div className="flex items-center space-x-3 mb-2">
            <div className="p-2 bg-lavender-200/20 rounded-xl text-lavender-200">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Faculty Member Registration</h1>
              <p className="text-xs text-lavender-200">
                Departmental Mentoring Coordinator & Academic Oversight Portal
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="m-6 p-4 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Full Name (with Honorific) *
              </label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Dr. K. Ramakrishna"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Faculty Employee ID *
              </label>
              <input
                type="text"
                name="employee_id"
                required
                value={formData.employee_id}
                onChange={handleChange}
                placeholder="e.g. GPREC-FAC-014"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Academic Department *
              </label>
              <select
                name="department"
                value={formData.department}
                onChange={handleChange}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              >
                {departmentsList.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Academic Designation *
              </label>
              <select
                name="designation"
                value={formData.designation}
                onChange={handleChange}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              >
                {designationsList.map(des => (
                  <option key={des} value={des}>{des}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Official College Email *
              </label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="e.g. ramakrishna@college.edu"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Personal Email (Backup)
              </label>
              <input
                type="email"
                name="personal_email"
                value={formData.personal_email}
                onChange={handleChange}
                placeholder="e.g. ramakrishna.k@gmail.com"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Contact Phone Number *
            </label>
            <input
              type="tel"
              name="phone"
              required
              value={formData.phone}
              onChange={handleChange}
              placeholder="e.g. +91 94401 23456"
              className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Account Password *
              </label>
              <input
                type="password"
                name="password"
                required
                minLength={8}
                value={formData.password}
                onChange={handleChange}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-charcoal mb-1">
                Confirm Password *
              </label>
              <input
                type="password"
                name="confirm_password"
                required
                value={formData.confirm_password}
                onChange={handleChange}
                placeholder="Confirm password"
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-platinum-300 focus:outline-none focus:border-mocha-500 text-charcoal"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-mocha-500 hover:bg-mocha-600 text-white font-bold rounded-xl shadow transition text-xs flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Registering Account...</span>
              </>
            ) : (
              <>
                <span>Complete Faculty Registration</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="text-center text-xs text-secondary-grey pt-2">
            Already registered?{' '}
            <Link to="/login" className="text-mocha-700 font-bold hover:underline">
              Sign In to Faculty Portal
            </Link>
          </div>
        </form>

      </div>
    </div>
  );
}
