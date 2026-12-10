import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/common/ErrorBoundary';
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
import QuarterFinals from './pages/QuarterFinals';
import SemiFinals from './pages/SemiFinals';
import Finals from './pages/Finals';
import KnockoutScoring from './pages/KnockoutScoring';
import MatchAnalytics from './pages/MatchAnalytics';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Live Scoreboard */}
            <Route path="/" element={<LiveScoreboard />} />
            <Route path="/live" element={<LiveScoreboard />} />

            {/* Dedicated Login Routes */}
            <Route path="/khanjan/referee/login" element={<Login portal="referee" />} />
            <Route path="/khanjan/admin/login" element={<Login portal="admin" />} />
            <Route path="/login" element={<Login />} />

            {/* Admin Routes */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/matches" element={<Matches />} />
              <Route path="/admin/teams" element={<Teams />} />
              <Route path="/admin/referees" element={<Referees />} />
              <Route path="/admin/leaderboard" element={<Leaderboard />} />
              <Route path="/admin/quarter-finals" element={<QuarterFinals />} />
              <Route path="/admin/semi-finals" element={<SemiFinals />} />
              <Route path="/admin/finals" element={<Finals />} />
              <Route path="/admin/knockout-scoring/:stage/:matchId" element={<KnockoutScoring />} />
              <Route path="/admin/knockouts" element={<Navigate to="/admin/quarter-finals" replace />} />
              <Route path="/admin/analytics" element={<MatchAnalytics />} />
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
              <Route path="/referee/quarter-finals" element={<QuarterFinals />} />
              <Route path="/referee/semi-finals" element={<SemiFinals />} />
              <Route path="/referee/finals" element={<Finals />} />
              <Route path="/referee/knockout-scoring/:stage/:matchId" element={<KnockoutScoring />} />
              <Route path="/referee/analytics" element={<MatchAnalytics />} />
              <Route path="/referee/knockouts" element={<Navigate to="/referee/quarter-finals" replace />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
