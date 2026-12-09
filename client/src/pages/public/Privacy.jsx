import React from 'react';
import { ShieldCheck, Lock, EyeOff, UserCheck, AlertCircle } from 'lucide-react';

export default function Privacy() {
  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Banner */}
        <div className="bg-white rounded-xl p-8 border border-platinum-300 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Institutional Compliance
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Privacy Policy & Mentoring Guidelines
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Official institutional regulations governing student records, alumni confidentiality, and meeting safety.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <ShieldCheck className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        {/* Content Card */}
        <div className="college-card p-6 sm:p-8 border border-platinum-300 space-y-6 text-sm text-secondary-grey leading-relaxed">
          
          <section className="space-y-2">
            <h2 className="text-base font-bold text-charcoal flex items-center space-x-2">
              <Lock className="w-4 h-4 text-mocha-500" />
              <span>1. Information Collection & Usage</span>
            </h2>
            <p>
              The G. Pulla Reddy Engineering College Alumni Mentoring Program collects student academic credentials (department, year, career interests) and alumni professional backgrounds (company, role, graduation year, expertise). This information is exclusively utilized to establish meaningful mentor pairings and schedule constructive guidance sessions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-charcoal flex items-center space-x-2">
              <EyeOff className="w-4 h-4 text-mocha-500" />
              <span>2. Strict Access Boundaries & Data Shielding</span>
            </h2>
            <p>
              Under no circumstances are private student telephone numbers or personal email addresses exposed on the public website. Alumni mentors are granted visibility strictly into their assigned student mentees (capped at 2–3 students). Unrelated student profiles are inaccessible to outside mentors.
            </p>
          </section>

          <section id="guidelines" className="space-y-2">
            <h2 className="text-base font-bold text-charcoal flex items-center space-x-2">
              <UserCheck className="w-4 h-4 text-mocha-500" />
              <span>3. Code of Conduct & Respectful Engagement</span>
            </h2>
            <p>
              All interactions across the Alumni Mentoring Program must uphold collegiate professionalism and mutual respect:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-2 text-xs">
              <li>Punctuality: Honor scheduled session times. Provide minimum 24-hour notice for cancellations.</li>
              <li>Academic Integrity: Mentors provide guidance and feedback; they do not write code or complete academic assignments on behalf of students.</li>
              <li>Professional Boundaries: Discussions must remain focused on career development, technical skills, resume building, and industry transitions.</li>
              <li>Zero Tolerance: Any harassment, discrimination, or abusive conduct results in immediate account deactivation and campus disciplinary review.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-charcoal flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-mocha-500" />
              <span>4. Administrative Oversight & Inquiries</span>
            </h2>
            <p>
              The Directorate of Alumni Affairs maintains administrative audit logs of approvals and mentor assignments. For inquiries regarding record amendments or program compliance, contact the Program Coordinator at <span className="font-semibold text-mocha-700">mentoring@college.edu</span>.
            </p>
          </section>

        </div>

      </div>
    </div>
  );
}
