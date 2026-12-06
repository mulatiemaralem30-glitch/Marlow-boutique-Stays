import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-amber-800' : 'text-stone-600 hover:text-stone-900'
    }`;

  function handleLogout() {
    logout();
    setOpen(false);
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-amber-100 font-display text-xl font-semibold">
            M
          </span>
          <div>
            <span className="font-display text-2xl font-semibold tracking-tight text-stone-900">
              Marlow
            </span>
            <span className="ml-2 hidden text-xs uppercase tracking-[0.18em] text-stone-500 sm:inline">
              Boutique Stays
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <NavLink to="/" end className={linkClass}>
            Explore Stays
          </NavLink>
          {user && (
            <NavLink to="/bookings" className={linkClass}>
              My Bookings
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={linkClass}>
              Admin Console
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="text-right">
                <p className="text-sm font-medium text-stone-900">{user.fullName}</p>
                <p className="text-xs text-stone-500 capitalize">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-amber-50 transition hover:bg-stone-800"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700 md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            {open ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {open && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <NavLink to="/" end onClick={() => setOpen(false)} className={linkClass}>
              Explore Stays
            </NavLink>
            {user && (
              <NavLink to="/bookings" onClick={() => setOpen(false)} className={linkClass}>
                My Bookings
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" onClick={() => setOpen(false)} className={linkClass}>
                Admin Console
              </NavLink>
            )}
            <div className="mt-2 border-t border-stone-100 pt-3">
              {user ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-stone-900">{user.fullName}</p>
                    <p className="text-xs text-stone-500 capitalize">{user.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-xl border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-xl border border-stone-300 py-2 text-center text-sm font-medium text-stone-700"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-xl bg-stone-900 py-2 text-center text-sm font-medium text-amber-50"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
