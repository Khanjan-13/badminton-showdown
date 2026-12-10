import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ allowedRoles, enforceCourtMatch = false }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const { courtId } = useParams();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'admin' ? '/admin/dashboard' : '/referee/dashboard';
    return <Navigate to={fallback} replace />;
  }

  if (
    enforceCourtMatch &&
    user.role === 'referee' &&
    courtId &&
    Number(courtId) !== Number(user.courtId)
  ) {
    return <Navigate to={`/referee/court/${user.courtId}`} replace />;
  }

  return <Outlet />;
}
