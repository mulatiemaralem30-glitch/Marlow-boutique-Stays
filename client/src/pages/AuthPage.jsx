import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const signedIn = isRegister
        ? await register({ fullName, email, phone, password })
        : await login({ email, password });

      if (redirectTo !== '/') {
        navigate(redirectTo, { replace: true });
      } else if (signedIn.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/bookings', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function signInDemo(demoEmail, demoPassword) {
    setBusy(true);
    setError('');
    try {
      const signedIn = await login({ email: demoEmail, password: demoPassword });
      navigate(signedIn.role === 'admin' ? '/admin' : '/bookings', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-stone-200 bg-white p-7 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">
          Marlow Account
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-stone-900">
          {isRegister ? 'Create your guest profile' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          {isRegister
            ? 'Reserve boutique stays and manage all itineraries in one place.'
            : 'Sign in to manage your upcoming reservations and payments.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Julian Mercer"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
            />
          </div>

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Phone (optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 415 555 0188"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-700"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-stone-900 py-3 text-sm font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-60"
          >
            {busy ? 'Please wait…' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        {!isRegister && (
          <div className="mt-6 rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Quick Demo Access
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => signInDemo('guest@marlow.test', 'GuestPass123!')}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
              >
                Demo Guest
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => signInDemo('admin@marlow.test', 'AdminPass123!')}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
              >
                Demo Admin
              </button>
            </div>
          </div>
        )}

        <p className="mt-5 text-center text-sm text-stone-600">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-amber-800 hover:underline">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to Marlow?{' '}
              <Link to="/register" className="font-semibold text-amber-800 hover:underline">
                Create an account
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
