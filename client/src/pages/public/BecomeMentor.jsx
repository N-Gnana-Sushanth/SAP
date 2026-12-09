import React from 'react';
import { Link } from 'react-router-dom';
import { Award, Clock, Users, BookOpen, CheckCircle, ArrowRight, HeartHandshake, Shield } from 'lucide-react';

export default function BecomeMentor() {
  const benefits = [
    {
      title: 'Give Back to Your Alma Mater',
      description: 'Make a direct, lifelong impact on the next generation of engineers, researchers, and campus innovators.',
      icon: HeartHandshake
    },
    {
      title: 'Scout Top Engineering Talent',
      description: 'Interact with high-potential students early in their academic journey for internships and placement pipelines.',
      icon: Users
    },
    {
      title: 'Develop Executive Leadership Skills',
      description: 'Coaching undergraduates sharpens your people leadership, empathy, and active listening capabilities.',
      icon: Award
    },
    {
      title: 'Expand Your Alumni Network',
      description: 'Connect with fellow alumni leaders across Fortune 500 tech firms, R&D labs, and fast-growing startups.',
      icon: BookOpen
    }
  ];

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Hero Banner */}
        <div className="bg-mocha-600 text-white p-8 sm:p-10 rounded-xl shadow-sm text-center">
          <span className="text-xs uppercase tracking-wider font-bold bg-lavender-300 text-mocha-900 px-3 py-1 rounded-full inline-block mb-3">
            Alumni Mentorship Initiative
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Share Your Experience. Empower the Next Generation.
          </h1>
          <p className="mt-3 text-platinum-200 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            As an alumnus of G. Pulla Reddy Engineering College, your professional journey holds invaluable insights. Join our dedicated community of alumni mentors guiding current undergraduates toward impactful careers.
          </p>
          <div className="mt-6">
            <Link
              to="/register/mentor"
              className="inline-flex items-center space-x-2 bg-lavender-300 hover:bg-lavender-400 text-mocha-900 font-bold px-6 py-3 rounded-lg text-sm shadow-md transition"
            >
              <span>Apply as an Alumni Mentor</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {benefits.map((b, i) => {
            const Icon = b.icon;
            return (
              <div key={i} className="college-card p-6 border border-platinum-300 flex items-start space-x-4">
                <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
                  <Icon className="w-6 h-6 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-charcoal">{b.title}</h3>
                  <p className="text-sm text-secondary-grey mt-1 leading-relaxed">
                    {b.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Expectations & Time Commitment */}
        <div className="college-card p-8 border border-platinum-300">
          <div className="flex items-center space-x-3 mb-6">
            <Clock className="w-6 h-6 text-mocha-500" />
            <h2 className="text-xl font-bold text-charcoal">
              Program Expectations & Time Commitment
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
            <div className="bg-platinum-100 p-5 rounded-xl border border-platinum-200">
              <span className="text-3xl font-extrabold text-mocha-600 block">1–2 hrs</span>
              <span className="text-xs uppercase font-bold text-mutedGrey tracking-wider mt-1 block">Monthly Commitment</span>
              <p className="text-xs text-secondary-grey mt-2">
                Typically 1 or 2 virtual or hybrid touchpoints per month based on your calendar availability.
              </p>
            </div>

            <div className="bg-platinum-100 p-5 rounded-xl border border-platinum-200">
              <span className="text-3xl font-extrabold text-mocha-600 block">2–3</span>
              <span className="text-xs uppercase font-bold text-mutedGrey tracking-wider mt-1 block">Mentees Maximum</span>
              <p className="text-xs text-secondary-grey mt-2">
                We strictly cap assignments at 2–3 students per mentor to keep engagements focused and manageable.
              </p>
            </div>

            <div className="bg-platinum-100 p-5 rounded-xl border border-platinum-200">
              <span className="text-3xl font-extrabold text-mocha-600 block">Flexible</span>
              <span className="text-xs uppercase font-bold text-mutedGrey tracking-wider mt-1 block">Meeting Slots</span>
              <p className="text-xs text-secondary-grey mt-2">
                Define your own time windows (weekends, weekday evenings) and provide your preferred meeting links.
              </p>
            </div>
          </div>
        </div>

        {/* Eligibility Criteria & CTA */}
        <div className="college-card p-8 border border-platinum-300">
          <h2 className="text-xl font-bold text-charcoal mb-4 flex items-center space-x-2">
            <Shield className="w-5 h-5 text-mocha-500" />
            <span>Eligibility Requirements</span>
          </h2>

          <ul className="space-y-2.5 text-sm text-secondary-grey mb-8">
            <li className="flex items-start space-x-2.5">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Graduated from G. Pulla Reddy Engineering College (undergraduate or postgraduate programme).</span>
            </li>
            <li className="flex items-start space-x-2.5">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Minimum 2+ years of full-time professional experience, startup venture leadership, or doctoral research.</span>
            </li>
            <li className="flex items-start space-x-2.5">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Commitment to maintaining respectful, supportive, and confidential mentorship interactions.</span>
            </li>
          </ul>

          <div className="p-6 rounded-xl bg-mocha-50 border border-mocha-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-base text-mocha-900">Ready to join our alumni mentor roster?</h4>
              <p className="text-xs text-secondary-grey mt-0.5">
                Registration takes under 3 minutes. Applications are reviewed within 48 hours.
              </p>
            </div>
            <Link
              to="/register/mentor"
              className="shrink-0 bg-mocha-500 hover:bg-mocha-600 text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-sm transition"
            >
              Start Mentor Registration →
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
