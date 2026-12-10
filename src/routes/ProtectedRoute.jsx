import { Link, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ allowedRoles, enforceCourtMatch = false }) {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const { courtId } = useParams();

  if (!isAuthenticated || !user) {
    const loginPath =
      allowedRoles?.length === 1 && allowedRoles[0] === 'admin'
        ? '/khanjan/admin/login'
        : allowedRoles?.length === 1 && allowedRoles[0] === 'referee'
          ? '/khanjan/referee/login'
          : '/login';
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }

  const normalizedRole = String(user.role || '').trim().toLowerCase();

  if (allowedRoles && !allowedRoles.includes(normalizedRole)) {
    const fallback =
      normalizedRole === 'admin'
        ? '/admin/dashboard'
        : normalizedRole === 'referee'
          ? '/referee/dashboard'
          : null;

    if (fallback && fallback !== location.pathname) {
      return <Navigate to={fallback} replace />;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F5F7] p-4">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-[#1D1D1F]">
            Unsupported account role
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            Your account role ({String(user.role || 'unknown')}) does not have
            permission to access this page.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to="/"
              className="inline-flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-[#1D1D1F] hover:bg-neutral-50"
            >
              Live Scoreboard
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-10 items-center rounded-xl bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (
    enforceCourtMatch &&
    normalizedRole === 'referee' &&
    courtId &&
    Number(courtId) !== Number(user.courtId)
  ) {
    const target = `/referee/court/${user.courtId || 1}`;
    if (location.pathname !== target) {
      return <Navigate to={target} replace />;
    }
  }

  return <Outlet />;
}
