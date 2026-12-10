import { useCallback, useEffect, useState } from 'react';
import { Play, RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAsyncData } from '../hooks/useAsyncData';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  KnockoutMatchCard,
  WaitingForHostCard,
} from '../components/tournament/KnockoutWidgets';
import {
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import * as knockoutService from '../services/knockoutService';
import { formatPlayers } from '../utils/formatters';

export default function Finals() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canManage = knockoutService.canManageKnockoutDraws(user);
  const basePath = isAdmin ? '/admin' : '/referee';

  const fetcher = useCallback(() => knockoutService.getKnockoutState(), []);
  const { data: state, loading, refreshing, error, reload, refresh } =
    useAsyncData(fetcher);

  const [busy, setBusy] = useState(false);
  const [confirmStart, setConfirmStart] = useState(false);
  const [confirmResetStage, setConfirmResetStage] = useState(false);
  const [resetMatchTarget, setResetMatchTarget] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const unsubscribe = knockoutService.subscribeToKnockouts(() => {
      void refresh();
    });
    return unsubscribe;
  }, [refresh]);

  const canScoreMatch = (match) =>
    isAdmin || Number(user?.courtId) === Number(match.courtId);

  const handleStartFinal = async () => {
    setBusy(true);
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.startFinal();
      setFeedback('Championship Final started on Court 1!');
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to start Final match.');
    } finally {
      setBusy(false);
      setConfirmStart(false);
    }
  };

  const handleResetMatch = async () => {
    if (!resetMatchTarget) return;
    setBusy(true);
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.resetKnockoutMatch(resetMatchTarget);
      setFeedback('Final match reset to 0 – 0 (Upcoming).');
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to reset Final match.');
    } finally {
      setBusy(false);
      setResetMatchTarget(null);
    }
  };

  const handleResetStage = async () => {
    setBusy(true);
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.resetKnockoutStage('final');
      setFeedback('Final match cleared.');
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to reset Final.');
    } finally {
      setBusy(false);
      setConfirmResetStage(false);
    }
  };

  return (
    <AppLayout>
      <PageHeader
        title="Championship Final"
        description="The 2 Semi-Final winners compete on Court 1 for the tournament championship."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={refreshing}
              onClick={refresh}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            {canManage && state?.finalMatch && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmResetStage(true)}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Final
              </Button>
            )}
          </div>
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
        <LoadingState message="Loading Final matchup..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          {/* Champion Banner */}
          {state.champion && (
            <Card
              padding="p-7"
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

          {/* Finalists Overview */}
          <Card padding="p-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h2 className="text-sm font-semibold text-[#1D1D1F]">
                Finalists (Semi-Final Winners)
              </h2>
              <span className="text-xs font-medium text-[#6E6E73]">
                {state.finalQualifiers.length}/2 qualified
              </span>
            </div>

            {state.finalQualifiers.length === 0 ? (
              <p className="mt-3 text-sm text-[#6E6E73]">
                The winners of SF1 and SF2 will advance here.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {state.finalQualifiers.map((team, idx) => (
                  <div
                    key={`${team.fromMatch}-${idx}`}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-4 py-3"
                  >
                    <div className="text-[11px] font-semibold text-emerald-700">
                      {team.fromMatch} Winner
                    </div>
                    <div className="mt-0.5 text-base font-semibold text-[#1D1D1F]">
                      {team.name}
                    </div>
                    <div className="text-xs text-[#6E6E73]">
                      {[team.player1, team.player2].filter(Boolean).join(' & ') || '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Referee 1 Start Final Control */}
          {canManage && state.sfComplete && !state.finalStarted && (
            <Card padding="p-5" className="border-blue-200/80 bg-blue-50/30">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#1D1D1F]">
                    Referee 1 Final Match Control
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6E6E73]">
                    Both Semi-Finals are complete. Start the Championship Final on Court 1.
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  loading={busy}
                  onClick={() => setConfirmStart(true)}
                >
                  <Play className="h-4 w-4" />
                  Start Final Match
                </Button>
              </div>
            </Card>
          )}

          {/* Final Match Card */}
          {!state.sfComplete ? (
            <WaitingForHostCard
              title="Semi-Finals Not Completed Yet"
              description={`Complete both Semi-Final matches (${state.finalQualifiers.length}/2 finalists decided) before starting the Final.`}
            />
          ) : !state.finalStarted && !canManage ? (
            <WaitingForHostCard
              title="Waiting for Referee 1 (Khanjan)"
              description="Referee 1 (Khanjan) has permission to start the Championship Final. Once started, the Final matchup will appear here automatically."
            />
          ) : state.finalStarted && state.finalMatch ? (
            <div className="max-w-xl">
              <KnockoutMatchCard
                match={state.finalMatch}
                stageStarted={state.finalStarted}
                canScore={canScoreMatch(state.finalMatch)}
                canReset={canManage}
                scoringUrl={`${basePath}/knockout-scoring/final/${state.finalMatch.id}`}
                onResetMatch={setResetMatchTarget}
              />
            </div>
          ) : (
            <WaitingForHostCard
              title="Ready to Start Final"
              description="Click 'Start Final Match' above to launch the Championship Final on Court 1."
            />
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmStart}
        title="Start Championship Final?"
        description="This will publish the Final match on Court 1 for all referees and start scoring."
        confirmLabel="Start Final"
        loading={busy}
        onConfirm={() => void handleStartFinal()}
        onCancel={() => setConfirmStart(false)}
      />

      <ConfirmDialog
        open={Boolean(resetMatchTarget)}
        title="Reset Final Match?"
        description="This will reset the Final score to 0 – 0, clear the champion, and set the match status back to Upcoming."
        confirmLabel="Reset Match"
        variant="danger"
        loading={busy}
        onConfirm={() => void handleResetMatch()}
        onCancel={() => setResetMatchTarget(null)}
      />

      <ConfirmDialog
        open={confirmResetStage}
        title="Clear Final Match?"
        description="This will remove the Final match so Referee 1 can recreate it."
        confirmLabel="Clear Final"
        variant="danger"
        loading={busy}
        onConfirm={() => void handleResetStage()}
        onCancel={() => setConfirmResetStage(false)}
      />
    </AppLayout>
  );
}
