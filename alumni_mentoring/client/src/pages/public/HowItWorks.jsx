import React from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, Search, Calendar, Award, CheckCircle2, ShieldCheck, ArrowRight } from 'lucide-react';

export default function HowItWorks() {
  const steps = [
    {
      step: '01',
      title: 'Profile Registration & Institutional Verification',
      subtitle: 'Setting up your verified collegiate identity',
      description: 'Students and alumni register with official academic credentials. Mentor profiles undergo administrative review by the Alumni Relations Office before matching commences.',
      icon: UserCheck
    },
    {
      step: '02',
      title: 'Mentor-Mentee Alignment & Match Requests',
      subtitle: 'Departmental alignment based on career aspirations',
      description: 'Verified students explore approved alumni mentors in their engineering discipline, submitting direct mentorship match requests or receiving coordinated departmental assignment.',
      icon: Search
    },
    {
      step: '03',
      title: 'Structured Sessions & Goal Setting',
      subtitle: 'Convenient scheduling and milestone tracking',
      description: 'Mentees request 1-on-1 virtual or hybrid mentoring sessions. Each student defines personal milestones (e.g., resume revamp, system design blueprints, interview prep) and tracks progress with their mentor.',
      icon: Calendar
    },
    {
      step: '04',
      title: 'Feedback, Growth & Continuous Impact',
      subtitle: 'Ensuring program accountability and excellence',
      description: 'Following each mentoring session, students submit confidential ratings and qualitative takeaways, while mentors log action items to guide the mentee’s next steps.',
      icon: Award
    }
  ];

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header Banner */}
        <div className="bg-mocha-600 text-white p-8 rounded-xl shadow-sm text-center">
          <span className="text-xs uppercase tracking-wider font-bold bg-lavender-300 text-mocha-900 px-3 py-1 rounded-full inline-block mb-3">
            Program Architecture
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            How the Alumni Mentoring Program Works
          </h1>
          <p className="mt-2 text-platinum-200 text-sm sm:text-base max-w-2xl mx-auto">
            A structured, secure, and goal-oriented four-step lifecycle designed to foster authentic professional mentorship across G. Pulla Reddy Engineering College.
          </p>
        </div>

        {/* 4 Detailed Steps */}
        <div className="space-y-6">
          {steps.map((s, idx) => {
            const Icon = s.icon;
            return (
              <div
                key={idx}
                className="college-card p-6 sm:p-8 border border-platinum-300 flex flex-col sm:flex-row items-start sm:items-center gap-6"
              >
                <div className="w-16 h-16 rounded-2xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 font-bold text-2xl border border-lavender-300">
                  {s.step}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center space-x-2">
                    <Icon className="w-5 h-5 text-mocha-500" />
                    <h3 className="font-bold text-lg text-charcoal">{s.title}</h3>
                  </div>
                  <p className="text-xs font-semibold text-mocha-600">{s.subtitle}</p>
                  <p className="text-sm text-secondary-grey leading-relaxed pt-1">
                    {s.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Program Standards & Etiquette */}
        <div className="college-card p-8 border border-platinum-300">
          <div className="flex items-center space-x-3 mb-4">
            <ShieldCheck className="w-6 h-6 text-mocha-500" />
            <h2 className="text-xl font-bold text-charcoal">
              Core Principles & Mentorship Etiquette
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-secondary-grey">
            <div className="p-4 rounded-lg bg-platinum-100 border border-platinum-200 space-y-1">
              <h4 className="font-semibold text-charcoal flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-mocha-600" />
                <span>Respect for Mentor Time</span>
              </h4>
              <p className="text-xs leading-relaxed">
                Alumni volunteer their time outside full-time professional commitments. Mentees are expected to arrive punctually with prepared agendas.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-platinum-100 border border-platinum-200 space-y-1">
              <h4 className="font-semibold text-charcoal flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-mocha-600" />
                <span>Confidentiality & Privacy</span>
              </h4>
              <p className="text-xs leading-relaxed">
                Discussions regarding academic challenges, interview hurdles, and proprietary career guidance remain private between mentor and mentee.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-platinum-100 border border-platinum-200 space-y-1">
              <h4 className="font-semibold text-charcoal flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-mocha-600" />
                <span>Balanced Capacity (2-3 Mentees)</span>
              </h4>
              <p className="text-xs leading-relaxed">
                Each mentor guides at most 2–3 students simultaneously, guaranteeing focused attention and meaningful long-term mentorship.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-platinum-100 border border-platinum-200 space-y-1">
              <h4 className="font-semibold text-charcoal flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-mocha-600" />
                <span>Single Primary Mentor Rule</span>
              </h4>
              <p className="text-xs leading-relaxed">
                Every student receives one designated primary alumni mentor to ensure continuous alignment and transparent milestone tracking.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-platinum-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-mutedGrey">
              Ready to take the next step in your college journey?
            </span>
            <div className="flex items-center space-x-3">
              <Link
                to="/register/student"
                className="text-xs font-semibold bg-lavender-300 hover:bg-lavender-400 text-mocha-900 px-4 py-2 rounded-lg transition"
              >
                Register as Student
              </Link>
              <Link
                to="/register/mentor"
                className="text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-4 py-2 rounded-lg transition"
              >
                Apply as Alumni Mentor
              </Link>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
