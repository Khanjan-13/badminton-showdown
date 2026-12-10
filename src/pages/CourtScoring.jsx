import { useCallback, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  Save,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAsyncData } from '../hooks/useAsyncData';
import AppLayout from '../components/layout/AppLayout';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ScoreControlCard from '../components/scoring/ScoreControlCard';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import * as tournamentService from '../services/tournamentService';
import { formatFullDateTime, formatPlayers } from '../utils/formatters';

function MatchScoringConsole({ match, onMatchUpdated }) {
  const [scoreA, setScoreA] = useState(() => Number(match.scoreA) || 0);
  const [scoreB, setScoreB] = useState(() => Number(match.scoreB) || 0);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isCompleted = match.status === 'Completed';
  const hasUnsavedChanges =
    !isCompleted &&
    (scoreA !== Number(match.scoreA) || scoreB !== Number(match.scoreB));

  const projectedWinner =
    scoreA > scoreB ? match.teamA : scoreB > scoreA ? match.teamB : null;

  const handleSaveScore = async () => {
    if (isCompleted) return;
    setSaving(true);
    setActionError('');
    setSuccessMsg('');
    try {
      const updated = await tournamentService.updateScore(match.id, {
        scoreA,
        scoreB,
      });
      onMatchUpdated(updated);
      setScoreA(updated.scoreA);
      setScoreB(updated.scoreB);
      setSuccessMsg(
        `Score saved for ${updated.displayId || updated.id} (${updated.scoreA} – ${updated.scoreB}).`
      );
    } catch (err) {
      setActionError(err.message || 'Failed to save score.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestComplete = () => {
    setActionError('');
    setSuccessMsg('');
    if (scoreA === scoreB) {
      setActionError(
        'Cannot complete a match with tied scores. Please record the winning point first.'
      );
      return;
    }
    setConfirmCompleteOpen(true);
  };

  const handleConfirmComplete = async () => {
    setCompleting(true);
    setActionError('');
    try {
      const completed = await tournamentService.completeMatch(match.id, {
        scoreA,
        scoreB,
      });
      onMatchUpdated(completed);
      setScoreA(completed.scoreA);
      setScoreB(completed.scoreB);
      setSuccessMsg(
        `Match ${completed.displayId || completed.id} completed. Winner: ${completed.winner?.name || 'Recorded'}.`
      );
      setConfirmCompleteOpen(false);
    } catch (err) {
      setActionError(err.message || 'Failed to complete match.');
      setConfirmCompleteOpen(false);
    } finally {
      setCompleting(false);
    }
  };

  return (
    <>
      {actionError && (
        <InlineAlert
          type="error"
          message={actionError}
          onDismiss={() => setActionError('')}
        />
      )}
      {successMsg && (
        <InlineAlert
          type="success"
          message={successMsg}
          onDismiss={() => setSuccessMsg('')}
        />
      )}

      {isCompleted && (
        <div className="flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-emerald-900">
                Match Completed • Winner: {match.winner?.name}
              </div>
              <div className="text-xs text-emerald-700">
                {formatPlayers(match.winner)} • Final Score: {match.scoreA} –{' '}
                {match.scoreB}
              </div>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
            <Lock className="h-3.5 w-3.5" />
            <span>Locked for referees</span>
          </div>
        </div>
      )}

      {/* Mobile-First Single-Game Scoreboard Controls */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ScoreControlCard
          label="Team A"
          team={match.teamA}
          score={scoreA}
          isWinner={
            isCompleted &&
            match.winnerId != null &&
            String(match.winnerId) === String(match.teamAId)
          }
          disabled={isCompleted || saving || completing}
          onIncrement={() => setScoreA((s) => Math.max(0, s + 1))}
          onDecrement={() => setScoreA((s) => Math.max(0, s - 1))}
        />

        <ScoreControlCard
          label="Team B"
          team={match.teamB}
          score={scoreB}
          isWinner={
            isCompleted &&
            match.winnerId != null &&
            String(match.winnerId) === String(match.teamBId)
          }
          disabled={isCompleted || saving || completing}
          onIncrement={() => setScoreB((s) => Math.max(0, s + 1))}
          onDecrement={() => setScoreB((s) => Math.max(0, s - 1))}
        />
      </div>

      {/* Action Bar */}
      {!isCompleted && (
        <Card padding="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-[#6E6E73]">
              {hasUnsavedChanges ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-orange-500" />
                  <span className="font-medium text-orange-700">
                    Unsaved score changes ({scoreA} – {scoreB})
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Scores synced with tournament server</span>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:flex sm:items-center">
              <Button
                variant="outline"
                size="xl"
                loading={saving}
                disabled={completing}
                onClick={handleSaveScore}
                className="w-full sm:w-auto"
              >
                <Save className="h-4 w-4" />
                Save Score
              </Button>

              <Button
                variant="success"
                size="xl"
                loading={completing}
                disabled={saving}
                onClick={handleRequestComplete}
                className="w-full sm:w-auto"
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Match
              </Button>
            </div>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={confirmCompleteOpen}
        title={`Complete Match ${match.displayId || match.id}?`}
        description={
          projectedWinner
            ? `Final score ${scoreA} – ${scoreB}. ${projectedWinner.name} (${formatPlayers(projectedWinner)}) will be recorded as the winner. Once completed, referees cannot edit this match.`
            : 'Confirm completing this match.'
        }
        confirmLabel="Complete Match"
        variant="success"
        loading={completing}
        onConfirm={handleConfirmComplete}
        onCancel={() => setConfirmCompleteOpen(false)}
      />
    </>
  );
}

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
      matches.find((m) => m.id === paramMatchId) ||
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
              if (m.id !== updated.id) return m;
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
                Round {activeMatch.round} • Match {activeMatch.displayId || activeMatch.id} • Single Game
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
              const isSelected = m.id === activeMatch?.id;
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
              onMatchUpdated={handleMatchUpdated}
            />
          )}
        </div>
      )}
    </AppLayout>
  );
}
