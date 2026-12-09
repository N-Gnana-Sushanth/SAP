import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Target, Star, Check, Settings, User, Search, Calendar, TrendingUp, 
  ArrowRight, Users, GraduationCap, Compass, Briefcase, Code, FileText, 
  Building2, Lightbulb 
} from 'lucide-react';

export default function Home() {
  return (
    <div className="bg-platinum-200 min-h-screen text-charcoal pb-16">
      
      {/* SECTION A: Campus Hero Banner (Matches Reference Image) */}
      <section className="relative w-full h-[260px] sm:h-[320px] md:h-[380px] overflow-hidden shadow-sm">
        {/* GPREC College Campus Photo */}
        <img
          src="/images/gprec-campus.jpg"
          alt="G. Pulla Reddy Engineering College (GPREC) Campus"
          className="w-full h-full object-cover object-center"
        />
        
        {/* Subtle dark gradient overlay to ensure text contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-charcoal/85 via-charcoal/60 to-transparent"></div>

        {/* Hero Content */}
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
            <div className="max-w-2xl text-left">
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight">
                Alumni Mentoring Program
              </h1>
              <p className="mt-3 text-base sm:text-lg md:text-xl text-platinum-100 font-normal">
                Guidance today. Greater opportunities tomorrow.
              </p>
              
              {/* Coordinated Pale Lavender & Mocha accent bar */}
              <div className="mt-4 flex items-center space-x-1.5">
                <div className="w-14 h-1.5 bg-lavender-300 rounded-full"></div>
                <div className="w-4 h-1.5 bg-mocha-400 rounded-full"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Container for Homepage Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 space-y-6 relative z-10">

        {/* SECTION B & C: Mission and What We Aim to Achieve (2 Columns on Desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Section B: Our Mission */}
          <div className="college-card p-6 sm:p-8 flex flex-col justify-between border border-platinum-300">
            <div>
              <div className="flex items-center space-x-3 mb-3">
                <div className="w-9 h-9 rounded-full bg-lavender-100 flex items-center justify-center text-mocha-500">
                  <Target className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-charcoal leading-none">
                    Our Mission
                  </h2>
                  <span className="text-xs font-medium text-mocha-600 block mt-0.5">
                    Connecting experience with ambition
                  </span>
                </div>
              </div>

              <p className="text-sm text-secondary-grey leading-relaxed text-justify sm:text-left mt-3">
                The Alumni Mentoring Program connects current students with experienced graduates to provide career guidance, skills development, internships, higher studies support and personal growth opportunities. We believe that the right guidance at the right time can help every student build a brighter and more successful future.
              </p>
            </div>
          </div>

          {/* Section C: What We Aim to Achieve */}
          <div className="college-card p-6 sm:p-8 flex flex-col justify-between border border-platinum-300">
            <div>
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-9 h-9 rounded-full bg-lavender-100 flex items-center justify-center text-mocha-500">
                  <Star className="w-5 h-5 stroke-[2.2]" />
                </div>
                <h2 className="text-xl font-bold text-charcoal">
                  What We Aim to Achieve
                </h2>
              </div>

              <ul className="space-y-2.5 text-sm text-secondary-grey">
                <li className="flex items-start space-x-2.5">
                  <div className="w-4 h-4 rounded-full bg-mocha-50 flex items-center justify-center text-mocha-600 shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>Build career confidence and help students make informed decisions.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <div className="w-4 h-4 rounded-full bg-mocha-50 flex items-center justify-center text-mocha-600 shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>Provide real-world insights from industry professionals and alumni.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <div className="w-4 h-4 rounded-full bg-mocha-50 flex items-center justify-center text-mocha-600 shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>Expand professional networks and create new opportunities.</span>
                </li>
                <li className="flex items-start space-x-2.5">
                  <div className="w-4 h-4 rounded-full bg-mocha-50 flex items-center justify-center text-mocha-600 shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>Foster lifelong relationships within our alumni community.</span>
                </li>
              </ul>
            </div>
          </div>

        </div>

        {/* SECTION D: How the Program Works (Full-Width Card with 4 Steps & Arrows) */}
        <div className="college-card p-6 sm:p-8 border border-platinum-300">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-9 h-9 rounded-full bg-lavender-100 flex items-center justify-center text-mocha-500">
              <Settings className="w-5 h-5 stroke-[2.2]" />
            </div>
            <h2 className="text-xl font-bold text-charcoal">
              How the Program Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start relative">
            
            {/* Step 1 */}
            <div className="flex flex-col items-center text-center relative group">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-8 h-8 rounded-full bg-lavender-300 text-mocha-900 font-bold text-sm flex items-center justify-center shadow-xs">
                  1
                </div>
                <div className="w-9 h-9 rounded-full bg-platinum-100 flex items-center justify-center text-mocha-600 group-hover:scale-110 transition">
                  <User className="w-5 h-5" />
                </div>
              </div>
              <h3 className="font-bold text-base text-charcoal">Register</h3>
              <p className="text-xs text-secondary-grey mt-1 max-w-[200px] leading-relaxed">
                Create your profile as an alumni mentor or student mentee.
              </p>

              {/* Connecting arrow for desktop */}
              <div className="hidden md:block absolute -right-3 top-4 text-platinum-400">
                <ArrowRight className="w-5 h-5 text-mocha-300" />
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col items-center text-center relative group">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-8 h-8 rounded-full bg-lavender-300 text-mocha-900 font-bold text-sm flex items-center justify-center shadow-xs">
                  2
                </div>
                <div className="w-9 h-9 rounded-full bg-platinum-100 flex items-center justify-center text-mocha-600 group-hover:scale-110 transition">
                  <Search className="w-5 h-5" />
                </div>
              </div>
              <h3 className="font-bold text-base text-charcoal">Find Your Mentor</h3>
              <p className="text-xs text-secondary-grey mt-1 max-w-[200px] leading-relaxed">
                Get matched with the right mentor based on your goals and interests.
              </p>

              {/* Connecting arrow for desktop */}
              <div className="hidden md:block absolute -right-3 top-4 text-platinum-400">
                <ArrowRight className="w-5 h-5 text-mocha-300" />
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col items-center text-center relative group">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-8 h-8 rounded-full bg-lavender-300 text-mocha-900 font-bold text-sm flex items-center justify-center shadow-xs">
                  3
                </div>
                <div className="w-9 h-9 rounded-full bg-platinum-100 flex items-center justify-center text-mocha-600 group-hover:scale-110 transition">
                  <Calendar className="w-5 h-5" />
                </div>
              </div>
              <h3 className="font-bold text-base text-charcoal">Meet and Learn</h3>
              <p className="text-xs text-secondary-grey mt-1 max-w-[200px] leading-relaxed">
                Schedule sessions, share your goals and gain valuable insights.
              </p>

              {/* Connecting arrow for desktop */}
              <div className="hidden md:block absolute -right-3 top-4 text-platinum-400">
                <ArrowRight className="w-5 h-5 text-mocha-300" />
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex flex-col items-center text-center relative group">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-8 h-8 rounded-full bg-lavender-300 text-mocha-900 font-bold text-sm flex items-center justify-center shadow-xs">
                  4
                </div>
                <div className="w-9 h-9 rounded-full bg-platinum-100 flex items-center justify-center text-mocha-600 group-hover:scale-110 transition">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <h3 className="font-bold text-base text-charcoal">Track Your Growth</h3>
              <p className="text-xs text-secondary-grey mt-1 max-w-[200px] leading-relaxed">
                Set goals, get feedback and measure your progress over time.
              </p>
            </div>

          </div>
        </div>

        {/* SECTION E: Who Can Participate? (Side-by-Side Cards) */}
        <div className="college-card p-6 sm:p-8 border border-platinum-300">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-9 h-9 rounded-full bg-lavender-100 flex items-center justify-center text-mocha-500">
              <Users className="w-5 h-5 stroke-[2.2]" />
            </div>
            <h2 className="text-xl font-bold text-charcoal">
              Who Can Participate?
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-platinum-200">
            
            {/* Left: Alumni Mentors */}
            <div className="pb-6 md:pb-0 md:pr-8 flex items-start space-x-4">
              <div className="w-12 h-12 rounded-full bg-platinum-100 flex items-center justify-center text-mocha-600 shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div className="space-y-3">
                <h3 className="font-bold text-base text-charcoal">Alumni Mentors</h3>
                <p className="text-sm text-secondary-grey leading-relaxed">
                  Our alumni are experienced professionals from diverse industries and backgrounds. As mentors, you can share your knowledge, provide guidance and make a meaningful difference in a student's life.
                </p>
                <div>
                  <Link
                    to="/register/mentor"
                    className="inline-flex items-center space-x-2 text-xs font-semibold bg-mocha-500 hover:bg-mocha-600 text-white px-4 py-2 rounded-lg shadow-xs transition"
                  >
                    <span>Become a Mentor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Right: Student Mentees */}
            <div className="pt-6 md:pt-0 md:pl-8 flex items-start space-x-4">
              <div className="w-12 h-12 rounded-full bg-lavender-100 flex items-center justify-center text-mocha-600 shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="space-y-3">
                <h3 className="font-bold text-base text-charcoal">Student Mentees</h3>
                <p className="text-sm text-secondary-grey leading-relaxed">
                  Current students can join the program to gain career guidance, learn from industry experience, explore opportunities and build valuable connections for the future.
                </p>
                <div>
                  <Link
                    to="/register/student"
                    className="inline-flex items-center space-x-2 text-xs font-semibold bg-lavender-300 hover:bg-lavender-400 text-mocha-900 px-4 py-2 rounded-lg shadow-xs transition"
                  >
                    <span>Register as a Student</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* SECTION F: Mentoring Areas (Horizontal Rounded Pills with Icons) */}
        <div className="college-card p-6 sm:p-8 border border-platinum-300">
          <div className="flex items-center space-x-3 mb-5">
            <div className="w-9 h-9 rounded-full bg-lavender-100 flex items-center justify-center text-mocha-500">
              <Compass className="w-5 h-5 stroke-[2.2]" />
            </div>
            <h2 className="text-xl font-bold text-charcoal">
              Mentoring Areas
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            
            <Link
              to="/find-mentor?industry=Career%20Planning"
              className="flex items-center justify-center space-x-2 py-2.5 px-3 rounded-full bg-platinum-100 hover:bg-lavender-100 border border-platinum-300 hover:border-lavender-300 transition text-xs font-medium text-charcoal group"
            >
              <Briefcase className="w-4 h-4 text-mocha-500 group-hover:scale-110 transition" />
              <span>Career Planning</span>
            </Link>

            <Link
              to="/find-mentor?industry=Technical"
              className="flex items-center justify-center space-x-2 py-2.5 px-3 rounded-full bg-platinum-100 hover:bg-lavender-100 border border-platinum-300 hover:border-lavender-300 transition text-xs font-medium text-charcoal group"
            >
              <Code className="w-4 h-4 text-mocha-500 group-hover:scale-110 transition" />
              <span>Technical Skills</span>
            </Link>

            <Link
              to="/find-mentor?industry=Resume"
              className="flex items-center justify-center space-x-2 py-2.5 px-3 rounded-full bg-platinum-100 hover:bg-lavender-100 border border-platinum-300 hover:border-lavender-300 transition text-xs font-medium text-charcoal group"
            >
              <FileText className="w-4 h-4 text-mocha-500 group-hover:scale-110 transition" />
              <span>Resume & Interviews</span>
            </Link>

            <Link
              to="/find-mentor?industry=Internship"
              className="flex items-center justify-center space-x-2 py-2.5 px-3 rounded-full bg-platinum-100 hover:bg-lavender-100 border border-platinum-300 hover:border-lavender-300 transition text-xs font-medium text-charcoal group"
            >
              <Building2 className="w-4 h-4 text-mocha-500 group-hover:scale-110 transition" />
              <span>Internships</span>
            </Link>

            <Link
              to="/find-mentor?industry=Higher%20Studies"
              className="flex items-center justify-center space-x-2 py-2.5 px-3 rounded-full bg-platinum-100 hover:bg-lavender-100 border border-platinum-300 hover:border-lavender-300 transition text-xs font-medium text-charcoal group"
            >
              <GraduationCap className="w-4 h-4 text-mocha-500 group-hover:scale-110 transition" />
              <span>Higher Studies</span>
            </Link>

            <Link
              to="/find-mentor?industry=Entrepreneurship"
              className="flex items-center justify-center space-x-2 py-2.5 px-3 rounded-full bg-platinum-100 hover:bg-lavender-100 border border-platinum-300 hover:border-lavender-300 transition text-xs font-medium text-charcoal group"
            >
              <Lightbulb className="w-4 h-4 text-mocha-500 group-hover:scale-110 transition" />
              <span>Entrepreneurship</span>
            </Link>

          </div>
        </div>

        {/* SECTION G: Community Call-to-Action (Mocha Brown Banner) */}
        <div className="relative rounded-xl overflow-hidden bg-mocha-700 text-white p-6 sm:p-8 shadow-md">
          {/* Subtle background overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-mocha-800 via-mocha-700 to-mocha-900 opacity-90"></div>
          
          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6">
            
            <div className="flex items-center space-x-4 max-w-2xl">
              <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center text-lavender-300 shrink-0 border border-white/20">
                <Users className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Build a Stronger Alumni Community
                </h3>
                <p className="text-sm text-platinum-200 mt-1 leading-relaxed">
                  Together we can create a supportive network that empowers students, strengthens alumni bonds and builds a brighter future for everyone.
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-3 shrink-0 w-full sm:w-auto justify-end">
              <Link
                to="/find-mentor"
                className="flex items-center space-x-2 bg-lavender-300 hover:bg-lavender-400 text-mocha-900 font-bold px-5 py-2.5 rounded-lg text-sm transition shadow-sm"
              >
                <span>Find a Mentor</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/become-mentor"
                className="flex items-center space-x-2 bg-mocha-900/80 hover:bg-mocha-900 text-white font-medium border border-white/30 px-5 py-2.5 rounded-lg text-sm transition"
              >
                <span>Become a Mentor</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
