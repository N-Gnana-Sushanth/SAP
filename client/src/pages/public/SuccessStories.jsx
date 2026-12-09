import React, { useState, useEffect } from 'react';
import { Quote, Briefcase, Award, GraduationCap } from 'lucide-react';
import { apiUrl } from '../../config/api';

export default function SuccessStories() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(apiUrl('/api/public/stories'))
      .then(res => res.json())
      .then(data => setStories(data.stories || []))
      .catch(err => console.error('Failed to load stories:', err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Banner */}
        <div className="bg-white rounded-xl p-8 border border-platinum-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Impact & Outcomes
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Alumni Mentoring Success Stories
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Real career transitions, research milestones, and placement breakthroughs achieved through collegiate mentorship.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <Award className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        {/* Stories Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-sm text-secondary-grey">Loading verified stories...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {stories.map((st) => (
              <div
                key={st.id}
                className="college-card p-6 sm:p-8 border border-platinum-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <Quote className="w-8 h-8 text-lavender-400 rotate-180" />
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-mocha-50 text-mocha-700 border border-mocha-200">
                      {st.year}
                    </span>
                  </div>

                  <p className="text-sm text-charcoal italic leading-relaxed mb-6 font-medium">
                    "{st.quote}"
                  </p>

                  <div className="p-3 bg-platinum-100 rounded-lg border border-platinum-200 space-y-1 mb-4">
                    <span className="text-[10px] uppercase font-bold text-mocha-600 tracking-wider block">
                      Program Outcome
                    </span>
                    <p className="text-xs font-semibold text-charcoal flex items-center space-x-1.5">
                      <Award className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{st.outcome}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-platinum-200 flex items-center justify-between text-xs text-secondary-grey">
                  <div>
                    <h4 className="font-bold text-charcoal">{st.student_name}</h4>
                    <p className="text-[11px] text-mutedGrey">{st.student_department}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-mocha-700">Guided by</p>
                    <p className="font-bold text-charcoal">{st.mentor_name}</p>
                    <p className="text-[10px] text-mutedGrey">{st.mentor_company}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
