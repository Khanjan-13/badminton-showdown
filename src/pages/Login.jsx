import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Radio, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import BrandLogo from '../components/common/BrandLogo';
import Button from '../components/common/Button';
import { InlineAlert } from '../components/common/StateMessage';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

const DEMO_ACCOUNTS = [
  { role: 'admin', label: 'Admin', email: 'admin@showdown.app', password: 'password123' },
  { role: 'referee', label: 'Court 1 Ref (Khanjan)', email: 'khanjan@showdown.app', password: 'password123' },
  { role: 'referee', label: 'Court 2 Ref', email: 'abhishek@showdown.app', password: 'password123' },
  { role: 'referee', label: 'Court 3 Ref', email: 'vraj@showdown.app', password: 'password123' },
];

export default function Login({ portal }) {
  const { isAuthenticated, user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const visibleDemoAccounts = portal
    ? DEMO_ACCOUNTS.filter((acc) => acc.role === portal)
    : DEMO_ACCOUNTS;

  const heading =
    portal === 'admin'
      ? 'Admin Sign In'
      : portal === 'referee'
        ? 'Referee Sign In'
        : 'Sign in to ShuttleOS';

  const subheading =
    portal === 'admin'
      ? 'Badminton Showdown 2026 • Tournament Administration'
      : portal === 'referee'
        ? 'Badminton Showdown 2026 • Court Scoring Console'
        : 'Badminton Showdown 2026 • Officials & Admin';

  if (isAuthenticated && user) {
    const target =
      user.role === 'admin' ? '/admin/dashboard' : '/referee/dashboard';
    return <Navigate to={target} replace />;
  }

  const validate = () => {
    const errors = {};
    const trimmed = email.trim();
    if (!trimmed) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const session = await login(email, password);
      const fromPath = location.state?.from?.pathname;
      const defaultPath =
        session.user.role === 'admin'
          ? '/admin/dashboard'
          : '/referee/dashboard';

      const isAllowedRedirect =
        fromPath &&
        ((session.user.role === 'admin' && fromPath.startsWith('/admin')) ||
          (session.user.role === 'referee' && fromPath.startsWith('/referee')));

      navigate(isAllowedRedirect ? fromPath : defaultPath, { replace: true });
    } catch (err) {
      setAuthError(err.message || 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setFieldErrors({});
    setAuthError('');
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F5F5F7] px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <BrandLogo subtitle="Badminton Showdown 2026" />
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#1D1D1F] shadow-2xs transition hover:bg-neutral-50"
        >
          <Radio className="h-3.5 w-3.5 text-orange-500" />
          <span>Public Live Scoreboard</span>
        </Link>
      </div>

      <div className="mx-auto my-8 w-full max-w-[410px]">
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-7 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-sm">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path d="M12 19l-5-11 5-3 5 3-5 11z" />
                <path d="M9.5 13.5h5" />
                <circle cx="12" cy="19.5" r="2" fill="currentColor" />
              </svg>
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-[#1D1D1F]">
              {heading}
            </h1>
            <p className="mt-1 text-sm text-[#6E6E73]">
              {subheading}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {authError && <InlineAlert type="error" message={authError} />}

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#424245]"
              >
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@showdown.app"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }
                  }}
                  className={`h-11 w-full rounded-xl border bg-[#FBFBFD] pr-3.5 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 focus:bg-white focus:outline-none ${
                    fieldErrors.email
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-neutral-200 focus:border-[#2563EB]'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-[#424245]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  className={`h-11 w-full rounded-xl border bg-[#FBFBFD] pr-11 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 focus:bg-white focus:outline-none ${
                    fieldErrors.password
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-neutral-200 focus:border-[#2563EB]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-neutral-400 transition hover:text-neutral-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="mt-2 w-full"
            >
              <span>Sign In</span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          {USE_MOCK && (
            <div className="mt-6 border-t border-neutral-100 pt-5">
              <div className="text-[11px] font-medium text-[#86868B]">
                Mock Mode Quick Fill (password: <code className="text-[#424245]">password123</code>)
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {visibleDemoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc)}
                    className="rounded-lg border border-neutral-200 bg-[#FBFBFD] px-2.5 py-1.5 text-left text-xs font-medium text-[#424245] transition hover:border-neutral-300 hover:bg-neutral-100"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="text-center text-xs text-[#86868B]">
        ShuttleOS Tournament Management • Light Theme SaaS Workspace
      </footer>
    </div>
  );
}
