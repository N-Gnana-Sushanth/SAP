import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { GraduationCap, Menu, X, User, LogOut, ChevronDown, LayoutDashboard, ShieldCheck } from 'lucide-react';

export default function Navbar({ onOpenDemoModal }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const navLinks = [
    { name: 'Overview', path: '/' },
    { name: 'How It Works', path: '/how-it-works' },
    { name: 'Find a Mentor', path: '/find-mentor' },
    { name: 'Become a Mentor', path: '/become-mentor' },
    { name: 'Events', path: '/events' },
    { name: 'Success Stories', path: '/success-stories' },
    { name: 'Contact', path: '/contact' },
  ];

  const isActive = (path) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  const getPortalPath = () => {
    if (!user) return '/login';
    if (user.role === 'admin') return '/portal/admin';
    if (user.role === 'mentor') return '/portal/mentor';
    if (user.role === 'faculty') return '/portal/faculty';
    return '/portal/student';
  };

  const isPortal = location.pathname.startsWith('/portal');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Dedicated authenticated portal header: Logo on Left, Only Logout button on Right
  if (isPortal) {
    return (
      <header className="bg-mocha-500 text-white shadow-md sticky top-0 z-50 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 flex-nowrap">
            {/* Left: College Logo and Program Title */}
            <div className="flex items-center space-x-2.5 sm:space-x-3 group flex-shrink-0">
              <div className="h-10 sm:h-11 w-10 sm:w-11 bg-white rounded-lg p-0.5 flex items-center justify-center shadow-xs border border-white/20 flex-shrink-0 overflow-hidden">
                <img
                  src="/images/GPREC.jpg"
                  alt="G. Pulla Reddy Engineering College Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="whitespace-nowrap">
                <span className="text-sm sm:text-base xl:text-lg font-bold tracking-tight text-white block leading-tight">
                  Alumni Mentoring Program
                </span>
                <span className="text-[9px] sm:text-[10px] xl:text-xs text-lavender-200 block tracking-wider uppercase font-semibold">
                  G. PULLA REDDY ENGINEERING COLLEGE
                </span>
              </div>
            </div>

            {/* Right: Only the Logout button */}
            <div className="flex items-center flex-shrink-0">
              <button
                onClick={handleLogout}
                className="flex items-center space-x-1.5 sm:space-x-2 bg-mocha-600 hover:bg-mocha-700 text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold border border-mocha-400/40 transition shadow-xs cursor-pointer"
                title="Sign out of your account"
              >
                <LogOut className="w-4 h-4 text-lavender-300 flex-shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="bg-mocha-500 text-white shadow-md sticky top-0 z-50 w-full">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 flex-nowrap">
          
          {/* Left: College Logo and Program Title */}
          <Link to="/" className="flex items-center space-x-2.5 sm:space-x-3 group flex-shrink-0">
            <div className="h-10 sm:h-11 w-10 sm:w-11 bg-white rounded-lg p-0.5 flex items-center justify-center shadow-xs border border-white/20 flex-shrink-0 overflow-hidden">
              <img
                src="/images/GPREC.jpg"
                alt="G. Pulla Reddy Engineering College Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="whitespace-nowrap">
              <span className="text-sm sm:text-base xl:text-lg font-bold tracking-tight text-white block leading-tight">
                Alumni Mentoring Program
              </span>
              <span className="text-[9px] sm:text-[10px] xl:text-xs text-lavender-200 block tracking-wider uppercase font-semibold">
                G. PULLA REDDY ENGINEERING COLLEGE
              </span>
            </div>
          </Link>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-3 xl:space-x-5 text-xs xl:text-sm font-medium flex-nowrap whitespace-nowrap">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`whitespace-nowrap transition-colors py-1 ${
                  isActive(link.path)
                    ? 'text-lavender-300 font-semibold border-b-2 border-lavender-300'
                    : 'text-white/90 hover:text-lavender-200'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </nav>

          {/* Right: Portal / Auth Actions */}
          <div className="hidden lg:flex items-center space-x-2 xl:space-x-3 flex-shrink-0 whitespace-nowrap">
            {/* Quick Demo Switcher Button for convenient testing */}
            <button
              onClick={onOpenDemoModal}
              className="text-xs bg-lavender-300/20 text-lavender-100 hover:bg-lavender-300/30 border border-lavender-300/40 px-2.5 py-1.5 rounded-md flex items-center space-x-1.5 transition font-medium whitespace-nowrap flex-shrink-0"
              title="Test with any of the 10 Student, 10 Mentor, or 1 Admin accounts"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-lavender-200 flex-shrink-0" />
              <span className="whitespace-nowrap">Demo Switcher</span>
            </button>

            {user ? (
              <div className="relative flex-shrink-0">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center space-x-2 bg-mocha-600 hover:bg-mocha-700 px-3 py-1.5 rounded-lg text-xs xl:text-sm text-white font-medium border border-mocha-400/40 transition whitespace-nowrap"
                >
                  <User className="w-4 h-4 text-lavender-300 flex-shrink-0" />
                  <span className="max-w-[120px] truncate">{user.name.split(' ')[0]}</span>
                  <span className="text-[10px] bg-lavender-300 text-mocha-900 font-bold px-1.5 py-0.5 rounded uppercase flex-shrink-0">
                    {user.role}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-white/70 flex-shrink-0" />
                </button>

                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-52 bg-white rounded-lg shadow-xl py-2 z-50 text-charcoal border border-platinum-300 text-sm"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-platinum-200">
                      <p className="font-semibold text-charcoal truncate">{user.name}</p>
                      <p className="text-xs text-mutedGrey truncate">{user.email}</p>
                    </div>

                    <Link
                      to={getPortalPath()}
                      className="flex items-center space-x-2 px-4 py-2 hover:bg-platinum-100 text-mocha-600 font-medium"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      <span>My Portal Dashboard</span>
                    </Link>

                    <button
                      onClick={logout}
                      className="w-full text-left flex items-center space-x-2 px-4 py-2 hover:bg-platinum-100 text-red-600"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-1.5 xl:space-x-2 flex-shrink-0">
                <Link
                  to="/login"
                  className="text-xs xl:text-sm text-white hover:text-lavender-200 px-2.5 py-1.5 font-medium transition whitespace-nowrap"
                >
                  Login
                </Link>
                <Link
                  to="/register/student"
                  className="text-xs xl:text-sm bg-lavender-300 hover:bg-lavender-400 text-mocha-900 px-3 py-1.5 rounded-lg font-semibold shadow-sm transition whitespace-nowrap"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="lg:hidden flex items-center space-x-2">
            <button
              onClick={onOpenDemoModal}
              className="text-xs bg-lavender-300/20 text-lavender-100 px-2 py-1 rounded border border-lavender-300/40 whitespace-nowrap"
            >
              Demo Switcher
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-white hover:text-lavender-200 p-2"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-mocha-600 border-t border-mocha-400/30 px-4 pt-3 pb-6 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 rounded-md text-sm font-medium ${
                isActive(link.path)
                  ? 'bg-mocha-700 text-lavender-300 font-semibold'
                  : 'text-white/90 hover:bg-mocha-700'
              }`}
            >
              {link.name}
            </Link>
          ))}

          <div className="pt-4 border-t border-mocha-400/30 flex flex-col space-y-2">
            {user ? (
              <>
                <Link
                  to={getPortalPath()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center bg-lavender-300 text-mocha-900 font-semibold py-2 rounded-lg text-sm"
                >
                  Go to {user.role.toUpperCase()} Portal
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-center bg-mocha-700 text-white py-2 rounded-lg text-sm"
                >
                  Sign Out ({user.email})
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-center border border-white/30 text-white font-medium py-2 rounded-lg text-sm"
                >
                  Login
                </Link>
                <Link
                  to="/register/student"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-center bg-lavender-300 text-mocha-900 font-semibold py-2 rounded-lg text-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
