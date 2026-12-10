import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import SummaryCards from '../components/dashboard/SummaryCards';
import CourtStatusCard from '../components/dashboard/CourtStatusCard';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable';
import MatchDetailModal from '../components/matches/MatchDetailModal';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import StatusBadge from '../components/common/StatusBadge';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';
import { formatPlayers, formatTimestamp } from '../utils/formatters';

export default function AdminDashboard() {
  const fetcher = useCallback(() => tournamentService.getDashboard(), []);
  const {
    data: dashboard,
    loading,
    refreshing,
    error,
    reload,
    refresh,
  } = useAsyncData(fetcher);

  const [feedback, setFeedback] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);

  const handleSaveCorrection = async (matchId, scores) => {
    await tournamentService.updateScore(matchId, scores);
    setFeedback(`Updated scores for ${matchId}.`);
    await refresh();
  };

  const summary = dashboard?.summary;
  const progressPercent = summary?.totalMatches
    ? Math.round((summary.completedMatches / summary.totalMatches) * 100)
    : 0;

  return (
    <AppLayout tournamentName={dashboard?.settings?.tournamentName}>
      <PageHeader
        title="Tournament Overview"
        description={
          dashboard?.settings
            ? `${dashboard.settings.tournamentName} • ${dashboard.settings.venue}`
            : 'Real-time overview of courts, matches, and standings.'
        }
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
            <Link to="/admin/matches">
              <Button variant="primary" size="sm">
                Manage Matches
              </Button>
            </Link>
          </>
        }
      />

      {feedback && (
        <div className="mb-5">
          <InlineAlert
            type="success"
            message={feedback}
            onDismiss={() => setFeedback('')}
          />
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading tournament dashboard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          <SummaryCards summary={summary} />

          {/* Tournament Progress Indicator */}
          <Card padding="p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#1D1D1F]">
                  Tournament Progress
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  {summary.completedMatches} of {summary.totalMatches} matches completed •{' '}
                  {summary.liveMatches} live now • {summary.upcomingMatches} upcoming
                </p>
              </div>
              <div className="text-sm font-semibold text-[#2563EB] tabular-nums">
                {progressPercent}% Complete
              </div>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </Card>

          {/* Three Court Status Cards */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1D1D1F]">
                Live Court Status
              </h2>
              <Link
                to="/live"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
              >
                Open public board <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {dashboard.courts.map((court) => (
                <CourtStatusCard
                  key={court.courtId}
                  court={court}
                  onOpenMatch={(m) => setSelectedMatch(m)}
                />
              ))}
            </div>
          </section>

          {/* Recent Match Results & Leaderboard Preview */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  Recent Match Results
                </h2>
                <Link
                  to="/admin/matches"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                >
                  All matches <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {dashboard.recentResults.length === 0 ? (
                <EmptyState
                  title="No completed matches yet"
                  description="Completed results will appear here once referees finish scoring."
                />
              ) : (
                <Card padding="p-0" className="divide-y divide-neutral-100 overflow-hidden">
                  {dashboard.recentResults.map((match) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => setSelectedMatch(match)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition hover:bg-neutral-50/80"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#86868B]">
                            {match.id} • Court {match.courtId}
                          </span>
                          <StatusBadge status={match.status} />
                        </div>
                        <div className="mt-1 truncate text-sm font-medium text-[#1D1D1F]">
                          {match.teamA?.name} vs {match.teamB?.name}
                        </div>
                        <div className="truncate text-xs text-[#6E6E73]">
                          Winner: {match.winner?.name || '—'} ({formatPlayers(match.winner)})
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-lg font-bold text-[#1D1D1F] tabular-nums">
                          {match.scoreA} – {match.scoreB}
                        </div>
                        <div className="text-[11px] text-[#86868B]">
                          {formatTimestamp(match.lastUpdated)}
                        </div>
                      </div>
                    </button>
                  ))}
                </Card>
              )}
            </section>

            <section className="lg:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  Standings Preview
                </h2>
                <Link
                  to="/admin/leaderboard"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                >
                  Full leaderboard <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <LeaderboardTable
                entries={dashboard.leaderboardPreview}
                compact
              />
            </section>
          </div>
        </div>
      )}

      <MatchDetailModal
        key={selectedMatch?.id || 'empty'}
        match={selectedMatch}
        allowCorrection={Boolean(dashboard?.settings?.allowScoreCorrection)}
        onClose={() => setSelectedMatch(null)}
        onSaveCorrection={handleSaveCorrection}
      />
    </AppLayout>
  );
}
