import { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  Flame,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useAsyncData } from '../hooks/useAsyncData';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import * as analyticsService from '../services/analyticsService';
import { canManageKnockoutDraws } from '../services/knockoutHelpers';
import { formatPlayers, formatTimestamp } from '../utils/formatters';

const STAGE_FILTERS = [
  { value: 'All', label: 'All Stages' },
  { value: 'group', label: 'Group Stage' },
  { value: 'quarter_final', label: 'Quarter-Finals' },
  { value: 'semi_final', label: 'Semi-Finals' },
  { value: 'final', label: 'Final' },
];

export default function MatchAnalytics() {
  const { user } = useAuth();
  const isAllowed = canManageKnockoutDraws(user);

  const fetcher = useCallback(async () => {
    if (!isAllowed) return null;
    return analyticsService.getMatchAnalytics();
  }, [isAllowed]);

  const { data, loading, refreshing, error, reload, refresh } = useAsyncData(
    fetcher,
    { immediate: isAllowed }
  );

  const [stageFilter, setStageFilter] = useState('All');
  const [courtFilter, setCourtFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');

  const filteredMatches = useMemo(() => {
    const list = data?.matches || [];
    return list.filter((m) => {
      if (stageFilter !== 'All' && m.stage !== stageFilter) return false;
      if (courtFilter !== 'All' && Number(m.courtId) !== Number(courtFilter)) {
        return false;
      }
      if (statusFilter !== 'All' && m.status !== statusFilter) return false;
      return true;
    });
  }, [data, stageFilter, courtFilter, statusFilter]);

  const scoredMatches = useMemo(
    () =>
      (data?.matches || []).filter(
        (m) => m.status === 'Completed' || m.status === 'Live'
      ),
    [data]
  );

  const maxMatchScore = useMemo(() => {
    let maxVal = 21;
    scoredMatches.forEach((m) => {
      if (m.scoreA > maxVal) maxVal = m.scoreA;
      if (m.scoreB > maxVal) maxVal = m.scoreB;
    });
    return maxVal;
  }, [scoredMatches]);

  const handleExportCsv = () => {
    const list = filteredMatches.length > 0 ? filteredMatches : data?.matches || [];
    if (list.length === 0) {
      setActionError('No matches available to export.');
      return;
    }
    analyticsService.downloadMatchesCsv(list);
    setFeedback(`Downloaded CSV for ${list.length} matches.`);
  };

  const handleConfirmResetAll = async () => {
    setResetting(true);
    setActionError('');
    setFeedback('');
    try {
      await analyticsService.resetAllTournamentData();
      setResetDialogOpen(false);
      setFeedback(
        'All tournament data has been reset to fresh 0–0 Upcoming matches and knockout draws cleared.'
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Failed to reset tournament data.');
      setResetDialogOpen(false);
    } finally {
      setResetting(false);
    }
  };

  if (!isAllowed) {
    return (
      <AppLayout>
        <Card padding="p-8" className="mx-auto max-w-lg text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-[#1D1D1F]">
            Analytics Access Restricted
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            Match Analytics, CSV Export, and Tournament Reset are restricted to
            Referee 1 (Khanjan) and Tournament Admin.
          </p>
          <div className="mt-6 flex justify-center">
            <Link to="/referee/dashboard">
              <Button variant="primary">Back to Dashboard</Button>
            </Link>
          </div>
        </Card>
      </AppLayout>
    );
  }

  const summary = data?.summary;

  return (
    <AppLayout>
      <PageHeader
        title="Match-Wise Analytics"
        description="Clean match-by-match performance breakdown, court utilization, CSV export, and tournament reset."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              loading={refreshing}
              onClick={refresh}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={loading || !data}
              onClick={handleExportCsv}
            >
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={loading || resetting}
              onClick={() => setResetDialogOpen(true)}
              className="border-red-200 text-red-700 hover:bg-red-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset All Data
            </Button>
          </>
        }
      />

      {actionError && (
        <div className="mb-4">
          <InlineAlert
            type="error"
            message={actionError}
            onDismiss={() => setActionError('')}
          />
        </div>
      )}
      {feedback && (
        <div className="mb-4">
          <InlineAlert
            type="success"
            message={feedback}
            onDismiss={() => setFeedback('')}
          />
        </div>
      )}

      {loading ? (
        <LoadingState message="Calculating match analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          {/* 1. Top KPI Strip */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
            <Card padding="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73]">
                <span>Completion</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-[#1D1D1F] tabular-nums">
                {summary.completedMatches}/{summary.totalMatches}
              </div>
              <div className="mt-1 text-xs text-[#6E6E73]">
                {summary.completionPct}% finished • {summary.liveMatches} live
              </div>
            </Card>

            <Card padding="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73]">
                <span>Total Points</span>
                <Activity className="h-4 w-4 text-[#2563EB]" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-[#1D1D1F] tabular-nums">
                {summary.totalPointsScored}
              </div>
              <div className="mt-1 text-xs text-[#6E6E73]">
                Avg {summary.avgPointsPerCompleted} pts/match
              </div>
            </Card>

            <Card padding="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73]">
                <span>Avg Win Margin</span>
                <BarChart3 className="h-4 w-4 text-[#2563EB]" />
              </div>
              <div className="mt-2 text-2xl font-semibold text-[#1D1D1F] tabular-nums">
                {summary.avgMargin}
              </div>
              <div className="mt-1 text-xs text-[#6E6E73]">
                Points difference per game
              </div>
            </Card>

            <Card padding="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73]">
                <span>Closest Match</span>
                <Flame className="h-4 w-4 text-orange-500" />
              </div>
              <div className="mt-2 truncate text-base font-semibold text-[#1D1D1F]">
                {summary.closestMatch
                  ? `${summary.closestMatch.displayId || summary.closestMatch.id} (${summary.closestMatch.scoreA}–${summary.closestMatch.scoreB})`
                  : '—'}
              </div>
              <div className="mt-1 truncate text-xs text-[#6E6E73]">
                {summary.closestMatch
                  ? `Margin: ${summary.closestMatch.margin} pts`
                  : 'No completed matches'}
              </div>
            </Card>

            <Card padding="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#6E6E73]">
                <span>Highest Scoring</span>
                <Trophy className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 truncate text-base font-semibold text-[#1D1D1F]">
                {summary.highestScoringMatch
                  ? `${summary.highestScoringMatch.displayId || summary.highestScoringMatch.id} (${summary.highestScoringMatch.totalPoints} pts)`
                  : '—'}
              </div>
              <div className="mt-1 truncate text-xs text-[#6E6E73]">
                {summary.highestScoringMatch
                  ? `${summary.highestScoringMatch.scoreA}–${summary.highestScoringMatch.scoreB}`
                  : 'No completed matches'}
              </div>
            </Card>
          </div>

          {/* 2. Court-Wise Breakdown & Match Score Bars */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Court Utilization */}
            <Card padding="p-5" className="lg:col-span-5">
              <h2 className="text-sm font-semibold text-[#1D1D1F]">
                Court-Wise Summary
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6E73]">
                Match completion and total points across all 3 courts
              </p>

              <div className="mt-4 space-y-4">
                {data.courtBreakdown.map((court) => {
                  const pct = court.total
                    ? Math.round((court.completed / court.total) * 100)
                    : 0;
                  return (
                    <div
                      key={court.courtId}
                      className="rounded-xl border border-neutral-100 bg-[#FBFBFD] p-3.5"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-[#1D1D1F]">
                          {court.courtName}
                        </span>
                        <span className="text-xs font-medium text-[#6E6E73] tabular-nums">
                          {court.completed}/{court.total} completed • {court.totalPoints} pts
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200/70">
                        <div
                          className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#86868B]">
                        <span>
                          {court.live} live • {court.upcoming} upcoming
                        </span>
                        <span>Avg {court.avgPoints} pts/match</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Visual Match-by-Match Score Comparison */}
            <Card padding="p-5" className="lg:col-span-7">
              <h2 className="text-sm font-semibold text-[#1D1D1F]">
                Match-Wise Score Comparison
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6E73]">
                Side-by-side points scored in live and completed matches
              </p>

              {scoredMatches.length === 0 ? (
                <div className="mt-6">
                  <EmptyState
                    title="No scored matches yet"
                    description="Visual score bars will appear once matches start scoring."
                  />
                </div>
              ) : (
                <div className="mt-4 max-h-[340px] space-y-3 overflow-y-auto pr-1">
                  {scoredMatches.map((m) => {
                    const widthA = Math.round((m.scoreA / maxMatchScore) * 100);
                    const widthB = Math.round((m.scoreB / maxMatchScore) * 100);
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl border border-neutral-100 bg-[#FBFBFD] p-3"
                      >
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#1D1D1F]">
                            {m.displayId || m.id} • {m.stageLabel} • Court {m.courtId}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-medium text-[#6E6E73] tabular-nums">
                              Diff: {m.margin}
                            </span>
                            <StatusBadge status={m.status} />
                          </div>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-24 truncate font-medium text-[#1D1D1F]">
                              {m.teamA?.name}
                            </span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-200/70">
                              <div
                                className={`h-full rounded-full ${
                                  m.scoreA >= m.scoreB
                                    ? 'bg-[#2563EB]'
                                    : 'bg-neutral-400'
                                }`}
                                style={{ width: `${widthA}%` }}
                              />
                            </div>
                            <span className="w-7 text-right font-bold text-[#1D1D1F] tabular-nums">
                              {m.scoreA}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="w-24 truncate font-medium text-[#1D1D1F]">
                              {m.teamB?.name}
                            </span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-200/70">
                              <div
                                className={`h-full rounded-full ${
                                  m.scoreB > m.scoreA
                                    ? 'bg-[#2563EB]'
                                    : 'bg-neutral-400'
                                }`}
                                style={{ width: `${widthB}%` }}
                              />
                            </div>
                            <span className="w-7 text-right font-bold text-[#1D1D1F] tabular-nums">
                              {m.scoreB}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* 3. Match-Wise Detailed Table */}
          <section className="space-y-3">
            <Card padding="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {STAGE_FILTERS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStageFilter(opt.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        stageFilter === opt.value
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-neutral-100 text-[#424245] hover:bg-neutral-200/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by court"
                    value={courtFilter}
                    onChange={(e) => setCourtFilter(e.target.value)}
                    className="h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="All">All Courts</option>
                    <option value="1">Court 1</option>
                    <option value="2">Court 2</option>
                    <option value="3">Court 3</option>
                  </select>

                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Upcoming">Upcoming</option>
                    <option value="Live">Live</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
            </Card>

            {filteredMatches.length === 0 ? (
              <EmptyState
                title="No matches match your filters"
                description="Adjust the stage, court, or status filter to inspect matches."
              />
            ) : (
              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200/80 bg-[#FBFBFD] text-xs font-semibold text-[#6E6E73]">
                        <th className="px-4 py-3">Match</th>
                        <th className="px-4 py-3">Stage</th>
                        <th className="px-4 py-3">Court</th>
                        <th className="px-4 py-3">Team A</th>
                        <th className="px-4 py-3">Team B</th>
                        <th className="px-4 py-3 text-center">Score</th>
                        <th className="px-4 py-3 text-right">Margin</th>
                        <th className="px-4 py-3 text-right">Total Pts</th>
                        <th className="px-4 py-3">Winner</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredMatches.map((m) => (
                        <tr
                          key={m.id}
                          className="transition-colors hover:bg-neutral-50/80"
                        >
                          <td className="px-4 py-3 font-semibold text-[#1D1D1F] tabular-nums">
                            {m.displayId || m.id}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#424245]">
                            {m.stageLabel}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#1D1D1F]">
                            Court {m.courtId}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[#1D1D1F]">
                              {m.teamA?.name || 'TBD'}
                            </div>
                            <div className="text-xs text-[#6E6E73]">
                              {formatPlayers(m.teamA)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[#1D1D1F]">
                              {m.teamB?.name || 'TBD'}
                            </div>
                            <div className="text-xs text-[#6E6E73]">
                              {formatPlayers(m.teamB)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-[#1D1D1F] tabular-nums">
                            {m.status === 'Upcoming'
                              ? '—'
                              : `${m.scoreA} – ${m.scoreB}`}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-semibold text-[#424245] tabular-nums">
                            {m.status === 'Upcoming' ? '—' : m.margin}
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-[#6E6E73] tabular-nums">
                            {m.status === 'Upcoming' ? '—' : m.totalPoints}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {m.winner ? (
                              <span className="font-medium text-emerald-700">
                                {m.winner.name}
                              </span>
                            ) : (
                              <span className="text-[#86868B]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={m.status} />
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6E6E73]">
                            {formatTimestamp(m.lastUpdated)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset All Tournament Data?"
        description="This will reset ALL Group Stage matches back to 0 – 0 (Upcoming) and clear all Quarter-Final, Semi-Final, and Final draws so you can start fresh like a new tournament. This action cannot be undone."
        confirmLabel="Reset Everything"
        variant="danger"
        loading={resetting}
        onConfirm={() => void handleConfirmResetAll()}
        onCancel={() => setResetDialogOpen(false)}
      />
    </AppLayout>
  );
}
