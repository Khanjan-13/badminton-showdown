import { useCallback, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAsyncData } from '../hooks/useAsyncData';
import AppLayout from '../components/layout/AppLayout';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import MatchScoringConsole from '../components/scoring/MatchScoringConsole';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common/StateMessage';
import * as tournamentService from '../services/tournamentService';
import { canManageKnockoutDraws } from '../services/knockoutHelpers';
import { formatFullDateTime } from '../utils/formatters';

export default function CourtScoring() {
  const { courtId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const numericCourtId = Number(courtId);
  const isAuthorizedCourt =
    user?.role === 'referee' && Number(user?.courtId) === numericCourtId;

  const fetcher = useCallback(async () => {
    if (!isAuthorizedCourt) return null;
    return tournamentService.getMatchesByCourt(numericCourtId);
  }, [numericCourtId, isAuthorizedCourt]);

  const { data: courtData, setData, loading, error, reload } = useAsyncData(
    fetcher,
    { immediate: isAuthorizedCourt }
  );

  const matches = useMemo(
    () => (Array.isArray(courtData?.matches) ? courtData.matches : []),
    [courtData]
  );
  const paramMatchId = searchParams.get('matchId');

  const activeMatch = useMemo(() => {
    if (matches.length === 0) return null;
    return (
      matches.find((m) => String(m.id) === String(paramMatchId)) ||
      matches.find((m) => m.status === 'Live') ||
      matches.find((m) => m.status === 'Upcoming') ||
      matches[0]
    );
  }, [matches, paramMatchId]);

  const handleSelectMatch = (match) => {
    setSearchParams({ matchId: match.id }, { replace: true });
  };

  const handleMatchUpdated = (updated) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            matches: prev.matches.map((m) => {
              if (String(m.id) !== String(updated.id)) return m;
              const winnerId = updated.winnerId ?? m.winnerId;
              const resolvedWinner =
                updated.winner ||
                (winnerId && String(winnerId) === String(m.teamAId)
                  ? m.teamA
                  : winnerId && String(winnerId) === String(m.teamBId)
                    ? m.teamB
                    : m.winner);
              return {
                ...m,
                ...updated,
                round: updated.round || m.round,
                courtId: updated.courtId || m.courtId,
                teamA: updated.teamA || m.teamA,
                teamB: updated.teamB || m.teamB,
                winnerId,
                winner: resolvedWinner,
              };
            }),
          }
        : prev
    );
  };

  if (!isAuthorizedCourt) {
    return (
      <AppLayout>
        <Card padding="p-8" className="mx-auto max-w-lg text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-[#1D1D1F]">
            Court Access Restricted
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            You are assigned to Court {user?.courtId}. You cannot view or score
            matches on Court {courtId}.
          </p>
          <div className="mt-6 flex justify-center">
            <Link to={`/referee/court/${user?.courtId}`}>
              <Button variant="primary">Go to Court {user?.courtId}</Button>
            </Link>
          </div>
        </Card>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {/* Top Bar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/referee/dashboard"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#1D1D1F] transition hover:bg-neutral-50"
            aria-label="Back to referee dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-tight text-[#1D1D1F] sm:text-2xl">
                Court {numericCourtId} Live Scoring
              </h1>
              {activeMatch && (
                <StatusBadge status={activeMatch.status} size="md" />
              )}
            </div>
            {activeMatch && (
              <p className="mt-0.5 text-xs text-[#6E6E73] sm:text-sm">
                Round {activeMatch.round} • Match{' '}
                {activeMatch.displayId || activeMatch.id} • Single Game
              </p>
            )}
          </div>
        </div>

        {activeMatch && (
          <div className="flex items-center gap-1.5 text-xs text-[#6E6E73]">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Last saved: {formatFullDateTime(activeMatch.lastUpdated)}
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingState
          message={`Loading Court ${numericCourtId} scoring console...`}
        />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : matches.length === 0 ? (
        <EmptyState
          title="No matches assigned"
          description={`There are currently no matches scheduled for Court ${numericCourtId}.`}
        />
      ) : (
        <div className="space-y-5">
          {/* Court Match Switcher */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {matches.map((m) => {
              const isSelected = String(m.id) === String(activeMatch?.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMatch(m)}
                  className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? 'border-[#2563EB] bg-blue-50/60 text-[#1D1D1F] ring-1 ring-[#2563EB]/20'
                      : 'border-neutral-200 bg-white text-[#424245] hover:bg-neutral-50'
                  }`}
                >
                  <span className="font-semibold">{m.displayId || m.id}</span>
                  <span className="text-[#86868B]">R{m.round}</span>
                  <StatusBadge status={m.status} />
                </button>
              );
            })}
          </div>

          {activeMatch && (
            <MatchScoringConsole
              key={activeMatch.id}
              match={activeMatch}
              canReset={canManageKnockoutDraws(user)}
              onSaveScore={(m, scores) =>
                tournamentService.updateScore(m.id, scores)
              }
              onCompleteMatch={(m, scores) =>
                tournamentService.completeMatch(m.id, scores)
              }
              onResetMatch={(m) => tournamentService.resetMatch(m.id)}
              onMatchUpdated={handleMatchUpdated}
            />
          )}
        </div>
      )}
    </AppLayout>
  );
}
