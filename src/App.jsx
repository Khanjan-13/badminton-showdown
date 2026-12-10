import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import ProtectedRoute from './routes/ProtectedRoute';

import Login from './pages/Login';
import LiveScoreboard from './pages/LiveScoreboard';
import AdminDashboard from './pages/AdminDashboard';
import Matches from './pages/Matches';
import Teams from './pages/Teams';
import Referees from './pages/Referees';
import Leaderboard from './pages/Leaderboard';
import Settings from './pages/Settings';
import RefereeDashboard from './pages/RefereeDashboard';
import CourtScoring from './pages/CourtScoring';

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin/dashboard' : '/referee/dashboard'}
        replace
      />
    );
  }
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/live" element={<LiveScoreboard />} />

          {/* Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/matches" element={<Matches />} />
            <Route path="/admin/teams" element={<Teams />} />
            <Route path="/admin/referees" element={<Referees />} />
            <Route path="/admin/leaderboard" element={<Leaderboard />} />
            <Route path="/admin/settings" element={<Settings />} />
          </Route>

          {/* Referee Routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['referee']} enforceCourtMatch />
            }
          >
            <Route path="/referee/dashboard" element={<RefereeDashboard />} />
            <Route path="/referee/court/:courtId" element={<CourtScoring />} />
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
