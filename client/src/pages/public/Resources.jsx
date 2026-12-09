import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../config/api';
import { BookOpen, ExternalLink, Download, FileText, Filter, CheckCircle2, ShieldAlert } from 'lucide-react';

export default function Resources() {
  const { token, user } = useAuth();
  const [resources, setResources] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    fetch(apiUrl('/api/student/resources'), {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: Access restricted to verified student accounts.`);
        return res.json();
      })
      .then(data => setResources(data.resources || []))
      .catch(err => {
        console.error('Failed to load resources:', err);
        setErrorMessage(err.message);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const categories = ['Guidelines', 'Career Planning', 'Technical Skills', 'Higher Studies'];

  const filtered = resources.filter(r => {
    if (selectedCategory === 'all') return true;
    return r.category === selectedCategory;
  });

  return (
    <div className="bg-platinum-200 min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Banner */}
        <div className="bg-white rounded-xl p-8 border border-platinum-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-bold text-mocha-600">
              Knowledge Repository
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
              Mentoring Learning Resources
            </h1>
            <p className="text-sm text-secondary-grey mt-1">
              Official institutional roadmaps, ATS resume templates, and whitepapers curated by alumni mentors.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0 border border-lavender-200">
            <BookOpen className="w-6 h-6 stroke-[2]" />
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="bg-white rounded-xl p-3 border border-platinum-300 shadow-sm flex flex-wrap gap-2 items-center">
          <span className="text-xs font-bold text-mutedGrey uppercase tracking-wider px-2 flex items-center space-x-1">
            <Filter className="w-3.5 h-3.5 text-mocha-600" />
            <span>Category:</span>
          </span>
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-mocha-500 text-white shadow-xs'
                : 'text-mutedGrey hover:bg-platinum-100'
            }`}
          >
            All Resources ({resources.length})
          </button>
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                selectedCategory === c
                  ? 'bg-mocha-500 text-white shadow-xs'
                  : 'text-mutedGrey hover:bg-platinum-100'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Resources Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-4 border-mocha-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-sm text-secondary-grey">Loading mentoring resources...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="college-card p-6 border border-platinum-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-lavender-100 text-mocha-900 border border-lavender-200">
                      {r.category}
                    </span>
                    {r.is_college_official === 1 && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Official College Asset</span>
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-charcoal mb-2">{r.title}</h3>
                  <p className="text-xs text-secondary-grey leading-relaxed mb-4">
                    {r.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-platinum-200 flex items-center justify-between">
                  <span className="text-[11px] text-mutedGrey">Direct Resource Access</span>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-mocha-600 hover:text-mocha-700 bg-mocha-50 hover:bg-mocha-100 px-3 py-1.5 rounded-md border border-mocha-200 transition"
                  >
                    <span>Open Material</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
