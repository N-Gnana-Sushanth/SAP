import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Mail, MapPin, Phone, ShieldCheck, Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-mocha-900 text-white/90 pt-12 pb-8 border-t border-mocha-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          
          {/* Col 1: College Identity */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-lg bg-mocha-600 flex items-center justify-center text-lavender-300">
                <GraduationCap className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-white">Alumni Mentoring</span>
            </div>
            <p className="text-sm text-platinum-300 leading-relaxed">
              G. Pulla Reddy Engineering College (Autonomous), Kurnool Alumni Mentoring Program connects students with established industry alumni for purposeful career guidance, skill acceleration, and lifelong professional networks.
            </p>
            <div className="pt-2 text-xs text-lavender-200">
              Approved by the Directorate of Alumni Affairs & Career Services.
            </div>
          </div>

          {/* Col 2: Navigation Links */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-b border-mocha-700 pb-2">
              Explore Pages
            </h4>
            <ul className="space-y-2 text-sm text-platinum-300">
              <li><Link to="/" className="hover:text-lavender-300 transition">Overview / Home</Link></li>
              <li><Link to="/how-it-works" className="hover:text-lavender-300 transition">How It Works</Link></li>
              <li><Link to="/find-mentor" className="hover:text-lavender-300 transition">Find a Mentor Directory</Link></li>
              <li><Link to="/become-mentor" className="hover:text-lavender-300 transition">Become a Mentor</Link></li>
              <li><Link to="/events" className="hover:text-lavender-300 transition">College Mentoring Events</Link></li>
              <li><Link to="/success-stories" className="hover:text-lavender-300 transition">Success Stories</Link></li>
            </ul>
          </div>

          {/* Col 3: Portals & Access */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-b border-mocha-700 pb-2">
              Three Portals
            </h4>
            <ul className="space-y-2 text-sm text-platinum-300">
              <li><Link to="/portal/student" className="hover:text-lavender-300 transition">Student Mentee Portal</Link></li>
              <li><Link to="/portal/mentor" className="hover:text-lavender-300 transition">Alumni Mentor Portal</Link></li>
              <li><Link to="/portal/admin" className="hover:text-lavender-300 transition">College Admin Portal</Link></li>
              <li><Link to="/register/student" className="hover:text-lavender-300 transition">Student Registration</Link></li>
              <li><Link to="/register/mentor" className="hover:text-lavender-300 transition">Alumni Mentor Registration</Link></li>
              <li><Link to="/privacy" className="hover:text-lavender-300 transition">Privacy Policy & Guidelines</Link></li>
            </ul>
          </div>

          {/* Col 4: Campus Contact Office */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-b border-mocha-700 pb-2">
              Program Office
            </h4>
            <div className="space-y-3 text-sm text-platinum-300">
              <div className="flex items-start space-x-2.5">
                <MapPin className="w-4 h-4 text-lavender-300 shrink-0 mt-0.5" />
                <span>Center for Career Advancement & Alumni Relations, GPREC Campus, Kurnool</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <Mail className="w-4 h-4 text-lavender-300 shrink-0" />
                <span>mentoring@gprec.ac.in</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <Phone className="w-4 h-4 text-lavender-300 shrink-0" />
                <span>Office: (08518) 270957 / 271017</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <ShieldCheck className="w-4 h-4 text-lavender-300 shrink-0" />
                <span>Hours: Mon - Fri (9:00 AM - 5:00 PM)</span>
              </div>
            </div>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-6 mt-6 border-t border-mocha-800 text-xs text-platinum-400 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} G. Pulla Reddy Engineering College (Autonomous), Kurnool. All rights reserved.</p>
          <div className="flex items-center space-x-4">
            <Link to="/privacy" className="hover:text-lavender-300">Privacy Policy</Link>
            <span>•</span>
            <Link to="/privacy#guidelines" className="hover:text-lavender-300">Program Rules</Link>
            <span>•</span>
            <Link to="/contact" className="hover:text-lavender-300">Help & Support</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
