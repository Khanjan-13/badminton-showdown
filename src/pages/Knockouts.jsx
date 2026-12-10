import { useCallback, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  Save,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAsyncData } from '../hooks/useAsyncData';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ScoreControlCard from '../components/scoring/ScoreControlCard';
import {
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import * as knockoutService from '../services/knockoutService';
import { formatPlayers } from '../utils/formatters';

function KnockoutScoreModal({ match, onClose, onSaved, onCompleted }) {
  const [scoreA, setScoreA] = useState(() => Number(match?.scoreA) || 0);
  const [scoreB, setScoreB] = useState(() => Number(match?.scoreB) || 0);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');

  if (!match) return null;

  const isCompleted = match.status === 'Completed';
  const projectedWinner =
    scoreA > scoreB ? match.teamA : scoreB > scoreA ? match.teamB : null;

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await onSaved(match, { scoreA, scoreB });
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save score.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestComplete = () => {
    setError('');
    if (scoreA === scoreB) {
      setError('A knockout match cannot finish with tied scores.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmComplete = async () => {
    setCompleting(true);
    setError('');
    try {
      await onCompleted(match, { scoreA, scoreB });
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to complete match.');
      setConfirmOpen(false);
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-[#F5F5F7] p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-semibold text-[#1D1D1F]">
                {match.displayId || match.id} • Court {match.courtId}
              </h3>
              <StatusBadge status={match.status} size="md" />
            </div>
            <p className="text-xs text-[#6E6E73]">Single-game knockout match</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white p-1.5 text-neutral-500 shadow-2xs hover:text-neutral-800"
            aria-label="Close scoring dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4">
            <InlineAlert type="error" message={error} />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

        {!isCompleted && (
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              size="lg"
              loading={saving}
              disabled={completing}
              onClick={handleSave}
            >
              <Save className="h-4 w-4" />
              Save Score
            </Button>
            <Button
              variant="success"
              size="lg"
              loading={completing}
              disabled={saving}
              onClick={handleRequestComplete}
            >
              <CheckCircle2 className="h-4 w-4" />
              Complete Match
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={`Complete ${match.displayId || match.id}?`}
        description={
          projectedWinner
            ? `Final score ${scoreA} – ${scoreB}. ${projectedWinner.name} (${formatPlayers(projectedWinner)}) will advance.`
            : 'Confirm completing this knockout match.'
        }
        confirmLabel="Complete Match"
        variant="success"
        loading={completing}
        onConfirm={handleConfirmComplete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

function KnockoutMatchCard({ match, canScore, onOpenScore }) {
  const isCompleted = match.status === 'Completed';

  return (
    <Card
      padding="p-4"
      className={
        match.status === 'Live'
          ? 'border-orange-200/90 ring-1 ring-orange-500/10'
          : ''
      }
    >
      <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#1D1D1F]">
            {match.displayId || match.id}
          </span>
          <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-[#424245]">
            Court {match.courtId}
          </span>
        </div>
        <StatusBadge status={match.status} />
      </div>

      <div className="mt-3 space-y-2">
        {[
          {
            team: match.teamA,
            score: match.scoreA,
            isWinner:
              isCompleted &&
              match.winnerId != null &&
              String(match.winnerId) === String(match.teamAId),
          },
          {
            team: match.teamB,
            score: match.scoreB,
            isWinner:
              isCompleted &&
              match.winnerId != null &&
              String(match.winnerId) === String(match.teamBId),
          },
        ].map((side, idx) => (
          <div
            key={idx}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
              side.isWinner
                ? 'border-emerald-200 bg-emerald-50/50'
                : 'border-neutral-100 bg-[#FBFBFD]'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-[#1D1D1F]">
                  {side.team?.name || 'TBD'}
                </span>
                {side.team?.group && (
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                    Grp {side.team.group}
                  </span>
                )}
                {side.isWinner && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    ADVANCE
                  </span>
                )}
              </div>
              <div className="truncate text-xs text-[#6E6E73]">
                {formatPlayers(side.team)}
              </div>
            </div>
            <span className="shrink-0 text-xl font-bold text-[#1D1D1F] tabular-nums">
              {side.score}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5">
        {isCompleted ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <Trophy className="h-3.5 w-3.5" />
            Winner: {match.winner?.name || 'Recorded'}
          </span>
        ) : (
          <span className="text-xs text-[#86868B]">
            {canScore ? 'Ready for scoring' : `Court ${match.courtId} referee only`}
          </span>
        )}

        {!isCompleted &&
          (canScore ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onOpenScore(match)}
            >
              Score Match
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#86868B]">
              <Lock className="h-3 w-3" />
              View only
            </span>
          ))}
      </div>
    </Card>
  );
}

export default function Knockouts() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const assignedCourtId = user?.courtId;

  const fetcher = useCallback(() => knockoutService.getKnockoutState(), []);
  const { data: state, loading, refreshing, error, reload, refresh } =
    useAsyncData(fetcher);

  const [busyAction, setBusyAction] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [scoringMatch, setScoringMatch] = useState(null);
  const [confirmDraw, setConfirmDraw] = useState(null);

  const canScoreMatch = (match) => {
    if (isAdmin) return true;
    return Number(assignedCourtId) === Number(match.courtId);
  };

  const handleGenerate = async (stage) => {
    setBusyAction(stage);
    setActionError('');
    setFeedback('');
    try {
      if (stage === 'qf') {
        await knockoutService.generateQuarterFinals();
        setFeedback(
          'Quarter-Final random draw generated: 4 teams (2 matches) on Court 1 and 4 teams (2 matches) on Court 2.'
        );
      } else if (stage === 'sf') {
        await knockoutService.generateSemiFinals();
        setFeedback(
          'Semi-Final random draw generated from the 4 Quarter-Final winners.'
        );
      } else if (stage === 'final') {
        await knockoutService.generateFinal();
        setFeedback('Championship Final match created on Court 1.');
      }
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to generate knockout draw.');
    } finally {
      setBusyAction('');
      setConfirmDraw(null);
    }
  };

  const handleSaveScore = async (match, scores) => {
    await knockoutService.saveKnockoutMatchScore(match, scores);
    setFeedback(`Saved score for ${match.displayId || match.id}.`);
    await refresh();
  };

  const handleCompleteMatch = async (match, scores) => {
    await knockoutService.completeKnockoutMatch(match, scores);
    setFeedback(`Completed ${match.displayId || match.id}.`);
    await refresh();
  };

  const qfHasStarted = state?.qfMatches?.some((m) => m.status !== 'Upcoming');
  const sfHasStarted = state?.sfMatches?.some((m) => m.status !== 'Upcoming');

  return (
    <AppLayout>
      <PageHeader
        title="Knockout Stage — QF, SF & Final"
        description="Quarter-Finals on Court 1 & Court 2 (4 teams / 2 matches per court), Semi-Finals, and Championship Final."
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
        <LoadingState message="Loading knockout bracket and qualifiers..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-8">
          {/* Champion Banner */}
          {state.champion && (
            <Card
              padding="p-6"
              className="border-emerald-300 bg-emerald-50/60 text-center"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                <Trophy className="h-6 w-6" />
              </div>
              <div className="mt-3 text-xs font-semibold tracking-wider text-emerald-700 uppercase">
                Tournament Champion
              </div>
              <h2 className="mt-1 text-2xl font-bold text-[#1D1D1F]">
                {state.champion.name}
              </h2>
              <p className="text-sm text-[#424245]">
                {formatPlayers(state.champion)}
              </p>
            </Card>
          )}

          {/* 1. Group A-D Top 2 Qualifiers */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1D1D1F]">
                1. Group Stage Qualifiers (Top 2 per Group)
              </h2>
              <span
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  state.overview.groupStageComplete
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-neutral-200 bg-white text-[#6E6E73]'
                }`}
              >
                {state.overview.groupStageComplete
                  ? 'Group Stage Complete • 8 Teams Qualified'
                  : `Group Stage: ${state.overview.completedGroupMatches}/${state.overview.totalGroupMatches} matches completed`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {state.overview.groups.map((group) => (
                <Card key={group.groupName} padding="p-4">
                  <div className="border-b border-neutral-100 pb-2 text-xs font-semibold text-[#1D1D1F]">
                    Group {group.groupName}
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {group.teams.map((t) => (
                      <li
                        key={t.teamId}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                          t.qualified
                            ? 'border-emerald-200/80 bg-emerald-50/50'
                            : 'border-neutral-100 bg-[#FBFBFD]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[#1D1D1F]">
                              #{t.groupRank} {t.teamName}
                            </span>
                            {t.qualified && (
                              <span className="rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Q
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-[#6E6E73]">
                            {t.playersLabel}
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold text-[#424245] tabular-nums">
                          {t.wins}W
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </section>

          {/* 2. Quarter-Finals (Court 1 & Court 2 Only) */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  2. Quarter-Finals (Court 1 &amp; Court 2 Only)
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  4 teams (2 matches) randomly assigned to Court 1, and 4 teams (2 matches) randomly assigned to Court 2. Top 2 winners per court advance.
                </p>
              </div>

              {state.overview.groupStageComplete && !qfHasStarted && (
                <Button
                  variant="primary"
                  size="sm"
                  loading={busyAction === 'qf'}
                  onClick={() =>
                    state.qfMatches.length > 0
                      ? setConfirmDraw('qf')
                      : void handleGenerate('qf')
                  }
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {state.qfMatches.length > 0
                    ? 'Reshuffle QF Draw'
                    : 'Generate Random QF Draw'}
                </Button>
              )}
            </div>

            {state.qfMatches.length === 0 ? (
              <Card padding="p-6">
                <p className="text-sm text-[#6E6E73]">
                  {state.overview.groupStageComplete
                    ? 'All group matches are finished. Click "Generate Random QF Draw" to randomly assign 4 teams to Court 1 and 4 teams to Court 2.'
                    : 'Quarter-Final draw will unlock automatically once all Group Stage matches are completed.'}
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {[
                  { courtNum: 1, matches: state.qfCourt1 },
                  { courtNum: 2, matches: state.qfCourt2 },
                ].map((courtGroup) => (
                  <div key={courtGroup.courtNum} className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-neutral-200/80 bg-white px-4 py-2.5">
                      <span className="text-sm font-semibold text-[#1D1D1F]">
                        Court {courtGroup.courtNum} • Quarter-Finals
                      </span>
                      <span className="text-xs font-medium text-[#6E6E73]">
                        2 matches • 4 teams → 2 Semi-Finalists
                      </span>
                    </div>

                    <div className="space-y-3">
                      {courtGroup.matches.map((match) => (
                        <KnockoutMatchCard
                          key={match.id}
                          match={match}
                          canScore={canScoreMatch(match)}
                          onOpenScore={setScoringMatch}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Semi-Finals */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  3. Semi-Finals (4 Winners → 2 Random Matches)
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  2 winners from Court 1 and 2 winners from Court 2 are randomly paired into 2 Semi-Final matches.
                </p>
              </div>

              {state.qfComplete && !sfHasStarted && (
                <Button
                  variant="primary"
                  size="sm"
                  loading={busyAction === 'sf'}
                  onClick={() =>
                    state.sfMatches.length > 0
                      ? setConfirmDraw('sf')
                      : void handleGenerate('sf')
                  }
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {state.sfMatches.length > 0
                    ? 'Reshuffle SF Draw'
                    : 'Generate Random SF Draw'}
                </Button>
              )}
            </div>

            {state.sfMatches.length === 0 ? (
              <Card padding="p-6">
                <p className="text-sm text-[#6E6E73]">
                  {state.qfComplete
                    ? 'All 4 Quarter-Finals are completed! Click "Generate Random SF Draw" to randomly pair the 4 Semi-Finalists.'
                    : `Qualified so far: ${state.sfQualifiers.length}/4 Semi-Finalists (${state.sfQualifiersFromCourt1.length}/2 from Court 1, ${state.sfQualifiersFromCourt2.length}/2 from Court 2).`}
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {state.sfMatches.map((match) => (
                  <KnockoutMatchCard
                    key={match.id}
                    match={match}
                    canScore={canScoreMatch(match)}
                    onOpenScore={setScoringMatch}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 4. Final */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  4. Championship Final
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  The 2 Semi-Final winners compete for the championship title.
                </p>
              </div>

              {state.sfComplete && !state.finalMatch && (
                <Button
                  variant="primary"
                  size="sm"
                  loading={busyAction === 'final'}
                  onClick={() => void handleGenerate('final')}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Create Final Match
                </Button>
              )}
            </div>

            {state.finalMatch ? (
              <div className="max-w-xl">
                <KnockoutMatchCard
                  match={state.finalMatch}
                  canScore={canScoreMatch(state.finalMatch)}
                  onOpenScore={setScoringMatch}
                />
              </div>
            ) : (
              <Card padding="p-6">
                <p className="text-sm text-[#6E6E73]">
                  {state.sfComplete
                    ? 'Both Semi-Finals are complete. Click "Create Final Match" to launch the Final.'
                    : `Finalists decided: ${state.finalQualifiers.length}/2.`}
                </p>
              </Card>
            )}
          </section>
        </div>
      )}

      <KnockoutScoreModal
        key={scoringMatch?.id || 'empty'}
        match={scoringMatch}
        onClose={() => setScoringMatch(null)}
        onSaved={handleSaveScore}
        onCompleted={handleCompleteMatch}
      />

      <ConfirmDialog
        open={Boolean(confirmDraw)}
        title={
          confirmDraw === 'qf'
            ? 'Reshuffle Quarter-Final Draw?'
            : 'Reshuffle Semi-Final Draw?'
        }
        description="This will randomly reassign the matchups for this knockout round before matches begin."
        confirmLabel="Reshuffle"
        loading={Boolean(busyAction)}
        onConfirm={() => confirmDraw && void handleGenerate(confirmDraw)}
        onCancel={() => setConfirmDraw(null)}
      />
    </AppLayout>
  );
}
