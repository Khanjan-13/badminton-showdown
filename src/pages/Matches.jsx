import { useCallback, useState } from 'react';
import { RefreshCw, SlidersHorizontal, Eye } from 'lucide-react';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import MatchDetailModal from '../components/matches/MatchDetailModal';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';
import { formatPlayers, formatTimestamp } from '../utils/formatters';

const STATUS_FILTERS = ['All', 'Upcoming', 'Live', 'Completed'];
const COURT_FILTERS = ['All', '1', '2', '3'];
const ROUND_FILTERS = ['All', '1', '2', '3', '4', '5'];

export default function Matches() {
  const [statusFilter, setStatusFilter] = useState('All');
  const [courtFilter, setCourtFilter] = useState('All');
  const [roundFilter, setRoundFilter] = useState('All');
  const [feedback, setFeedback] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);

  const fetcher = useCallback(async () => {
    const [matches, settings] = await Promise.all([
      tournamentService.getMatches({
        status: statusFilter,
        courtId: courtFilter,
        round: roundFilter,
      }),
      tournamentService.getSettings(),
    ]);
    return { matches, settings };
  }, [statusFilter, courtFilter, roundFilter]);

  const { data, loading, refreshing, error, reload, refresh } =
    useAsyncData(fetcher);

  const matches = data?.matches || [];
  const settings = data?.settings || null;

  const handleSaveCorrection = async (matchId, scores) => {
    await tournamentService.updateScore(matchId, scores);
    setFeedback(`Score corrected for match ${matchId}.`);
    await refresh();
  };

  const resetFilters = () => {
    setStatusFilter('All');
    setCourtFilter('All');
    setRoundFilter('All');
  };

  return (
    <AppLayout tournamentName={settings?.tournamentName}>
      <PageHeader
        title="Tournament Matches"
        description="All 15 scheduled matches across 5 rounds and 3 courts."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={refresh}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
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

      {/* Filter Bar */}
      <Card padding="p-4" className="mb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  statusFilter === status
                    ? 'bg-[#2563EB] text-white shadow-2xs'
                    : 'bg-neutral-100 text-[#424245] hover:bg-neutral-200/70'
                }`}
              >
                {status === 'All' ? 'All Matches' : status}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-[#6E6E73]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters:</span>
            </div>

            <select
              aria-label="Filter by court"
              value={courtFilter}
              onChange={(e) => setCourtFilter(e.target.value)}
              className="h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#2563EB] focus:outline-none"
            >
              {COURT_FILTERS.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Courts' : `Court ${c}`}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by round"
              value={roundFilter}
              onChange={(e) => setRoundFilter(e.target.value)}
              className="h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#1D1D1F] focus:border-[#2563EB] focus:outline-none"
            >
              {ROUND_FILTERS.map((r) => (
                <option key={r} value={r}>
                  {r === 'All' ? 'All Rounds' : `Round ${r}`}
                </option>
              ))}
            </select>

            {(statusFilter !== 'All' || courtFilter !== 'All' || roundFilter !== 'All') && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingState message="Loading matches schedule..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : matches.length === 0 ? (
        <EmptyState
          title="No matches match your filters"
          description="Try clearing or adjusting the status, court, or round filter."
          action={
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-[#FBFBFD] text-xs font-semibold text-[#6E6E73]">
                  <th className="px-4 py-3">Match ID</th>
                  <th className="px-4 py-3">Round</th>
                  <th className="px-4 py-3">Court</th>
                  <th className="px-4 py-3">Team A</th>
                  <th className="px-4 py-3">Team B</th>
                  <th className="px-4 py-3 text-center">Score</th>
                  <th className="px-4 py-3">Winner</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Updated</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {matches.map((match) => (
                  <tr
                    key={match.id}
                    className="transition-colors hover:bg-neutral-50/80"
                  >
                    <td className="px-4 py-3.5 font-semibold text-[#1D1D1F] tabular-nums">
                      {match.displayId || match.id}
                    </td>
                    <td className="px-4 py-3.5 text-[#424245]">
                      Round {match.round}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#1D1D1F]">
                      Court {match.courtId}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#1D1D1F]">
                        {match.teamA?.name}
                      </div>
                      <div className="text-xs text-[#6E6E73]">
                        {formatPlayers(match.teamA)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#1D1D1F]">
                        {match.teamB?.name}
                      </div>
                      <div className="text-xs text-[#6E6E73]">
                        {formatPlayers(match.teamB)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-[#1D1D1F] tabular-nums">
                      {match.status === 'Upcoming'
                        ? '—'
                        : `${match.scoreA} – ${match.scoreB}`}
                    </td>
                    <td className="px-4 py-3.5">
                      {match.winner ? (
                        <span className="font-medium text-emerald-700">
                          {match.winner.name}
                        </span>
                      ) : (
                        <span className="text-[#86868B]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={match.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#6E6E73]">
                      {formatTimestamp(match.lastUpdated)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedMatch(match)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <MatchDetailModal
        key={selectedMatch?.id || 'empty'}
        match={selectedMatch}
        allowCorrection={Boolean(settings?.allowScoreCorrection)}
        onClose={() => setSelectedMatch(null)}
        onSaveCorrection={handleSaveCorrection}
      />
    </AppLayout>
  );
}
