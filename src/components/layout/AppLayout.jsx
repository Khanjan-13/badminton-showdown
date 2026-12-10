import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Swords,
  Users,
  ShieldCheck,
  Trophy,
  Settings,
  LogOut,
  Menu,
  X,
  Radio,
  ClipboardEdit,
  ExternalLink,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { canManageKnockoutDraws } from '../../services/knockoutHelpers';
import BrandLogo from '../common/BrandLogo';
import ConfirmDialog from '../common/ConfirmDialog';

export default function AppLayout({ children, tournamentName = 'Badminton Showdown 2026' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const canViewAnalytics = canManageKnockoutDraws(user);

  const navItems = isAdmin
    ? [
        { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/admin/matches', label: 'Matches', icon: Swords },
        { to: '/admin/teams', label: 'Teams', icon: Users },
        { to: '/admin/referees', label: 'Referees', icon: ShieldCheck },
        { to: '/admin/leaderboard', label: 'Leaderboard', icon: Trophy },
        { to: '/admin/quarter-finals', label: 'Quarter-Finals', icon: Swords },
        { to: '/admin/semi-finals', label: 'Semi-Finals', icon: Swords },
        { to: '/admin/finals', label: 'Final', icon: Trophy },
        { to: '/admin/analytics', label: 'Match Analytics', icon: BarChart3 },
        { to: '/admin/settings', label: 'Settings', icon: Settings },
      ]
    : [
        { to: '/referee/dashboard', label: 'Court Dashboard', icon: LayoutDashboard },
        {
          to: `/referee/court/${user?.courtId || 1}`,
          label: `Court ${user?.courtId || 1} Scoring`,
          icon: ClipboardEdit,
        },
        { to: '/referee/quarter-finals', label: 'Quarter-Finals', icon: Swords },
        { to: '/referee/semi-finals', label: 'Semi-Finals', icon: Swords },
        { to: '/referee/finals', label: 'Final', icon: Trophy },
        ...(canViewAnalytics
          ? [{ to: '/referee/analytics', label: 'Match Analytics', icon: BarChart3 }]
          : []),
      ];

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    logout();
    navigate(isAdmin ? '/khanjan/admin/login' : '/khanjan/referee/login', {
      replace: true,
    });
  };

  const renderNavLinks = (onNavigate) => (
    <nav className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#2563EB]/10 text-[#2563EB]'
                  : 'text-[#424245] hover:bg-neutral-100 hover:text-[#1D1D1F]'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-neutral-200/80 bg-white lg:flex">
        <div className="border-b border-neutral-100 px-5 py-5">
          <BrandLogo subtitle={tournamentName} />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#86868B] uppercase">
            {isAdmin ? 'Administration' : `Court ${user?.courtId} Official`}
          </div>
          {renderNavLinks()}

          <div className="mt-6 border-t border-neutral-100 pt-4">
            <div className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#86868B] uppercase">
              Public View
            </div>
            <NavLink
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-[#424245] transition-colors hover:bg-neutral-100 hover:text-[#1D1D1F]"
            >
              <span className="flex items-center gap-3">
                <Radio className="h-[18px] w-[18px] text-orange-500" />
                Live Scoreboard
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-neutral-400" />
            </NavLink>
          </div>
        </div>

        <div className="border-t border-neutral-100 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-[#F5F5F7] px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-semibold text-[#2563EB] shadow-2xs border border-neutral-200/60">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[#1D1D1F]">
                {user?.name}
              </div>
              <div className="truncate text-[11px] text-[#6E6E73]">
                {isAdmin ? 'Tournament Admin' : `Court ${user?.courtId} Referee`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#6E6E73] transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-neutral-200/80 bg-white/95 px-4 backdrop-blur-md lg:hidden">
        <BrandLogo subtitle={tournamentName} />
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#1D1D1F] transition hover:bg-neutral-50"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
              <BrandLogo subtitle={tournamentName} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavLinks(() => setMobileMenuOpen(false))}
              <div className="mt-5 border-t border-neutral-100 pt-4">
                <NavLink
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-[#424245] hover:bg-neutral-100"
                >
                  <span className="flex items-center gap-3">
                    <Radio className="h-[18px] w-[18px] text-orange-500" />
                    Public Live Scoreboard
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-neutral-400" />
                </NavLink>
              </div>
            </div>
            <div className="border-t border-neutral-100 p-4">
              <div className="mb-3 px-2">
                <div className="text-sm font-semibold text-[#1D1D1F]">{user?.name}</div>
                <div className="text-xs text-[#6E6E73]">{user?.email}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLogoutConfirmOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      <ConfirmDialog
        open={logoutConfirmOpen}
        title="Sign out of ShuttleOS?"
        description="You will be returned to the sign-in screen. Any unsaved score changes will be lost."
        confirmLabel="Sign out"
        variant="danger"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
