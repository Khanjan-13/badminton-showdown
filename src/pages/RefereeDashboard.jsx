import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Radio,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import QuarterFinalsSection from '../components/tournament/QuarterFinalsSection';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';
import * as analyticsService from '../services/analyticsService';
import { canManageKnockoutDraws } from '../services/knockoutHelpers';
import { formatPlayers, formatTimestamp } from '../utils/formatters';

export default function RefereeDashboard() {
  const { user } = useAuth();
  const assignedCourtId = user?.courtId;
  const isKhanjan = canManageKnockoutDraws(user);

  const [exporting, setExporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');

  const fetcher = useCallback(async () => {
    if (!assignedCourtId) {
      throw new Error('No court is assigned to your account.');
    }
    const [courtData, quarterFinals] = await Promise.all([
      tournamentService.getMatchesByCourt(assignedCourtId),
      tournamentService.getQuarterFinalOverview().catch(() => null),
    ]);
    return { ...courtData, quarterFinals };
  }, [assignedCourtId]);

  const {
    data: courtData,
    loading,
    refreshing,
    error,
    reload,
    refresh,
  } = useAsyncData(fetcher);

  const { currentMatch, upcomingMatches, completedMatches } = useMemo(() => {
    const matches = Array.isArray(courtData?.matches) ? courtData.matches : [];
    const live = matches.find((m) => m.status === 'Live');
    const upcoming = matches.filter((m) => m.status === 'Upcoming');
    const completed = matches.filter((m) => m.status === 'Completed');

    return {
      currentMatch: live || upcoming[0] || null,
      upcomingMatches: live ? upcoming : upcoming.slice(1),
      completedMatches: completed,
    };
  }, [courtData]);

  const handleExportCsv = async () => {
    setExporting(true);
    setActionError('');
    setFeedback('');
    try {
      const analytics = await analyticsService.getMatchAnalytics();
      analyticsService.downloadMatchesCsv(analytics.matches);
      setFeedback(`Downloaded match-wise CSV (${analytics.matches.length} matches).`);
    } catch (err) {
      setActionError(err.message || 'Unable to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmResetAll = async () => {
    setResetting(true);
    setActionError('');
    setFeedback('');
    try {
      await analyticsService.resetAllTournamentData();
      setResetDialogOpen(false);
      setFeedback(
        'All tournament data reset to 0–0 Upcoming matches and knockout stages cleared.'
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to reset tournament data.');
      setResetDialogOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <AppLayout>
      <PageHeader
        title={`Court ${assignedCourtId || '—'} Dashboard`}
        description={`Assigned referee console for ${user?.name || 'Official'}. You have exclusive scoring access to Court ${assignedCourtId}.`}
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
            <Link to="/referee/quarter-finals">
              <Button variant="outline" size="sm">
                Quarter-Finals
              </Button>
            </Link>
            <Link to="/referee/semi-finals">
              <Button variant="outline" size="sm">
                Semi-Finals
              </Button>
            </Link>
            <Link to="/referee/finals">
              <Button variant="outline" size="sm">
                Final
              </Button>
            </Link>
            {isKhanjan && (
              <Link to="/referee/analytics">
                <Button variant="outline" size="sm">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics
                </Button>
              </Link>
            )}
            {currentMatch && (
              <Link to={`/referee/court/${assignedCourtId}?matchId=${currentMatch.id}`}>
                <Button variant="primary" size="sm">
                  Open Scoring
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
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

      {isKhanjan && (
        <Card padding="p-4" className="mb-6 border-blue-200/80 bg-blue-50/25">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold text-[#1D1D1F]">
                Referee 1 Controls (Khanjan)
              </div>
              <p className="text-xs text-[#6E6E73]">
                View match-wise analytics, export all scores as CSV, or reset the entire tournament for a fresh start.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/referee/analytics">
                <Button variant="outline" size="sm">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics Dashboard
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                loading={exporting}
                onClick={() => void handleExportCsv()}
              >
                <Download className="h-3.5 w-3.5" />
                Download Match CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={resetting}
                onClick={() => setResetDialogOpen(true)}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All Data
              </Button>
            </div>
          </div>
        </Card>
      )}

      {loading ? (
        <LoadingState message={`Loading Court ${assignedCourtId} matches...`} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          {/* Current / Active Match Highlight */}
          <section>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
              <Radio className="h-4 w-4 text-orange-500" />
              <span>Current Match on Court {assignedCourtId}</span>
            </div>

            {currentMatch ? (
              <Card padding="p-6" className="border-neutral-200/90">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-[#1D1D1F]">
                        {currentMatch.displayId || currentMatch.id} • Round {currentMatch.round}
                      </span>
                      <StatusBadge status={currentMatch.status} size="md" />
                    </div>
                    <p className="mt-1 text-xs text-[#6E6E73]">
                      Last updated {formatTimestamp(currentMatch.lastUpdated)}
                    </p>
                  </div>

                  <Link
                    to={`/referee/court/${assignedCourtId}?matchId=${currentMatch.id}`}
                  >
                    <Button variant="primary" size="lg" className="w-full sm:w-auto">
                      {currentMatch.status === 'Live'
                        ? 'Resume Live Scoring'
                        : 'Start Match Scoring'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { team: currentMatch.teamA, score: currentMatch.scoreA },
                    { team: currentMatch.teamB, score: currentMatch.scoreB },
                  ].map((side, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-neutral-100 bg-[#FBFBFD] px-4 py-3.5"
                    >
                      <div>
                        <div className="text-base font-semibold text-[#1D1D1F]">
                          {side.team?.name}
                        </div>
                        <div className="text-xs text-[#6E6E73]">
                          {formatPlayers(side.team)}
                        </div>
                      </div>
                      <div className="text-3xl font-bold text-[#1D1D1F] tabular-nums">
                        {side.score}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : (
              <EmptyState
                title="All matches on this court are completed"
                description="There are no active or upcoming matches left on your assigned court."
              />
            )}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Upcoming Matches */}
            <section>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
                <Clock className="h-4 w-4 text-neutral-500" />
                <span>Upcoming on Court {assignedCourtId}</span>
              </div>

              {upcomingMatches.length === 0 ? (
                <EmptyState
                  title="No more upcoming matches"
                  description="All queued matches for this court are either live or completed."
                />
              ) : (
                <Card padding="p-0" className="divide-y divide-neutral-100 overflow-hidden">
                  {upcomingMatches.map((match) => (
                    <div
                      key={match.id}
                      className="flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#86868B]">
                            {match.displayId || match.id} • Round {match.round}
                          </span>
                          <StatusBadge status={match.status} />
                        </div>
                        <div className="mt-1 truncate text-sm font-semibold text-[#1D1D1F]">
                          {match.teamA?.name} vs {match.teamB?.name}
                        </div>
                        <div className="truncate text-xs text-[#6E6E73]">
                          {formatPlayers(match.teamA)} • {formatPlayers(match.teamB)}
                        </div>
                      </div>
                      <Link
                        to={`/referee/court/${assignedCourtId}?matchId=${match.id}`}
                        className="shrink-0"
                      >
                        <Button variant="outline" size="sm">
                          Open
                        </Button>
                      </Link>
                    </div>
                  ))}
                </Card>
              )}
            </section>

            {/* Completed Matches */}
            <section>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Completed on Court {assignedCourtId}</span>
              </div>

              {completedMatches.length === 0 ? (
                <EmptyState
                  title="No completed matches yet"
                  description="Finished matches on this court will be listed here."
                />
              ) : (
                <Card padding="p-0" className="divide-y divide-neutral-100 overflow-hidden">
                  {completedMatches.map((match) => (
                    <div
                      key={match.id}
                      className="flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#86868B]">
                            {match.displayId || match.id} • Round {match.round}
                          </span>
                          <StatusBadge status={match.status} />
                        </div>
                        <div className="mt-1 truncate text-sm font-semibold text-[#1D1D1F]">
                          {match.teamA?.name} vs {match.teamB?.name}
                        </div>
                        <div className="truncate text-xs text-emerald-700 font-medium">
                          Winner: {match.winner?.name}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-base font-bold text-[#1D1D1F] tabular-nums">
                          {match.scoreA} – {match.scoreB}
                        </div>
                        <Link
                          to={`/referee/court/${assignedCourtId}?matchId=${match.id}`}
                          className="text-xs font-medium text-[#2563EB] hover:underline"
                        >
                          Edit / View
                        </Link>
                      </div>
                    </div>
                  ))}
                </Card>
              )}
            </section>
          </div>

          {/* Quarter-Finals Section */}
          <QuarterFinalsSection
            quarterFinals={courtData?.quarterFinals}
            assignedCourtId={assignedCourtId}
            showWhenUnconfigured
          />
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
