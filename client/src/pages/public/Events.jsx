import React, { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, User, Tag, Sparkles } from 'lucide-react';
import { apiUrl } from '../../config/api';

export default function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(apiUrl('/api/public/events'))
      .then(res => res.json())
      .then(data => setEvents(data.events || []))
      .catch(err => console.error('Failed to load events:', err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Page Banner */}
        <div className="bg-white rounded-xl p-8 border border-platinum-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Campus Engagements
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              College Mentoring Events
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Workshops, keynote panels, and technical roundtables hosted by distinguished alumni for current students.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <Calendar className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        {/* Events Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-sm text-secondary-grey">Loading upcoming college events...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center border border-platinum-300 space-y-3">
            <Sparkles className="w-10 h-10 text-mutedGrey mx-auto" />
            <h3 className="font-bold text-base text-charcoal">No upcoming events currently scheduled</h3>
            <p className="text-xs text-secondary-grey max-w-md mx-auto">
              The Directorate of Alumni Affairs schedules events periodically throughout the academic semester. Check back soon or visit your portal for latest notices.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="college-card p-6 sm:p-8 border border-platinum-300 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-lavender-200 text-mocha-900 border border-lavender-300">
                      {ev.category}
                    </span>
                    <span className="text-xs text-mutedGrey flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-mocha-500" />
                      <span>{ev.date}</span>
                    </span>
                    <span className="text-xs text-mutedGrey flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-mocha-500" />
                      <span>{ev.time}</span>
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-charcoal">{ev.title}</h3>
                  <p className="text-xs text-secondary-grey leading-relaxed">{ev.description}</p>

                  <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-secondary-grey border-t border-platinum-200">
                    <div className="flex items-center space-x-1.5">
                      <User className="w-3.5 h-3.5 text-mocha-500" />
                      <span className="font-medium text-charcoal">{ev.speaker}</span>
                      {ev.speaker_role && <span className="text-mutedGrey">({ev.speaker_role})</span>}
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <MapPin className="w-3.5 h-3.5 text-mocha-500" />
                      <span>{ev.location}</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 w-full md:w-auto">
                  <span className="inline-block w-full md:w-auto text-center text-xs bg-mocha-50 text-mocha-700 font-semibold px-4 py-2 rounded-lg border border-mocha-200">
                    Open to All Students
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
