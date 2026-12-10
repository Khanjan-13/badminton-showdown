import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, RefreshCw, RotateCcw, Shuffle } from 'lucide-react';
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

export default function SemiFinals() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canManage = knockoutService.canManageKnockoutDraws(user);
  const basePath = isAdmin ? '/admin' : '/referee';

  const fetcher = useCallback(() => knockoutService.getKnockoutState(), []);
  const { data: state, loading, refreshing, error, reload, refresh } =
    useAsyncData(fetcher);

  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [resetMatchTarget, setResetMatchTarget] = useState(null);

  useEffect(() => {
    const unsubscribe = knockoutService.subscribeToKnockouts(() => {
      void refresh();
    });
    return unsubscribe;
  }, [refresh]);

  const canScoreMatch = (match) =>
    isAdmin || Number(user?.courtId) === Number(match.courtId);

  const handleShuffle = async () => {
    setBusy('shuffle');
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.shuffleSemiFinals();
      setFeedback(
        'Semi-Final draw shuffled randomly from all 4 Quarter-Final winners.'
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to shuffle Semi-Finals.');
    } finally {
      setBusy('');
      setConfirmAction(null);
    }
  };

  const handleStart = async () => {
    setBusy('start');
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.startSemiFinals();
      setFeedback(
        'Semi-Finals started! Court 1 and Court 2 matchups are now live for all referees.'
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to start Semi-Finals.');
    } finally {
      setBusy('');
      setConfirmAction(null);
    }
  };

  const handleResetMatch = async () => {
    if (!resetMatchTarget) return;
    setBusy('reset-match');
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.resetKnockoutMatch(resetMatchTarget);
      setFeedback(
        `Match ${resetMatchTarget.displayId || resetMatchTarget.id} reset to 0 – 0 (Upcoming).`
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to reset match.');
    } finally {
      setBusy('');
      setResetMatchTarget(null);
    }
  };

  const handleResetStage = async () => {
    setBusy('reset-stage');
    setActionError('');
    setFeedback('');
    try {
      await knockoutService.resetKnockoutStage('semi_final');
      setFeedback('Semi-Final draw cleared. You can shuffle a fresh draw.');
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to reset Semi-Finals.');
    } finally {
      setBusy('');
      setConfirmAction(null);
    }
  };

  return (
    <AppLayout>
      <PageHeader
        title="Semi-Finals"
        description="4 Quarter-Final winners (2 from Court 1 + 2 from Court 2) randomly paired into 2 Semi-Finals. 2 winners advance to the Final."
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
            <Link to={`${basePath}/finals`}>
              <Button variant="outline" size="sm">
                Final
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            {canManage && state?.sfMatches?.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmAction('reset-stage')}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Draw
              </Button>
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

      {loading ? (
        <LoadingState message="Loading Semi-Finalists..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          {/* 4 Semi-Final Qualifiers */}
          <Card padding="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
              <h2 className="text-sm font-semibold text-[#1D1D1F]">
                Semi-Final Qualifiers (2 from Court 1 • 2 from Court 2)
              </h2>
              <span className="text-xs font-medium text-[#6E6E73]">
                {state.sfQualifiers.length}/4 qualified
              </span>
            </div>

            {state.sfQualifiers.length === 0 ? (
              <p className="mt-3 text-sm text-[#6E6E73]">
                Winners from the Quarter-Final matches on Court 1 and Court 2 will appear here.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {state.sfQualifiers.map((team, idx) => (
                  <div
                    key={`${team.fromMatch}-${idx}`}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3.5 py-2.5"
                  >
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Court {team.fromCourt} • {team.fromMatch} Winner
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-[#1D1D1F]">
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

          {/* Controls for Referee 1 (Khanjan) / Admin */}
          {canManage && state.qfComplete && !state.sfStarted && (
            <Card padding="p-5" className="border-blue-200/80 bg-blue-50/30">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#1D1D1F]">
                    Referee 1 Semi-Final Controls
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6E6E73]">
                    Randomly pair the 4 Semi-Finalists into SF1 (Court 1) and SF2 (Court 2), then click Start Semi-Finals.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="outline"
                    size="md"
                    loading={busy === 'shuffle'}
                    disabled={busy === 'start'}
                    onClick={() =>
                      state.sfMatches.length > 0
                        ? setConfirmAction('shuffle')
                        : void handleShuffle()
                    }
                  >
                    <Shuffle className="h-4 w-4" />
                    {state.sfMatches.length > 0
                      ? 'Reshuffle Semi-Finals'
                      : 'Shuffle Semi-Finals'}
                  </Button>

                  {state.sfMatches.length === 2 && (
                    <Button
                      variant="primary"
                      size="md"
                      loading={busy === 'start'}
                      disabled={busy === 'shuffle'}
                      onClick={() => setConfirmAction('start')}
                    >
                      <Play className="h-4 w-4" />
                      Start Semi-Finals
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Matches Display */}
          {!state.qfComplete ? (
            <WaitingForHostCard
              title="Quarter-Finals Not Completed Yet"
              description={`Complete all 4 Quarter-Final matches (${state.sfQualifiers.length}/4 winners decided) before Semi-Finals can begin.`}
            />
          ) : !state.sfStarted && !canManage ? (
            <WaitingForHostCard
              title="Waiting for Referee 1 (Khanjan)"
              description="Referee 1 (Khanjan) has permission to shuffle and start the Semi-Finals. Once started, the matchups will appear here automatically."
            />
          ) : state.sfMatches.length === 0 ? (
            <WaitingForHostCard
              title="Semi-Final Draw Not Generated Yet"
              description="Click 'Shuffle Semi-Finals' above to randomly pair the 4 Semi-Finalists."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {state.sfMatches.map((match) => (
                <KnockoutMatchCard
                  key={match.id}
                  match={match}
                  stageStarted={state.sfStarted}
                  canScore={canScoreMatch(match)}
                  canReset={canManage}
                  scoringUrl={`${basePath}/knockout-scoring/semi_final/${match.id}`}
                  onResetMatch={setResetMatchTarget}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'start'
            ? 'Start Semi-Finals?'
            : confirmAction === 'reset-stage'
              ? 'Reset Semi-Final Draw?'
              : 'Reshuffle Semi-Final Matches?'
        }
        description={
          confirmAction === 'start'
            ? 'This will make the Semi-Final matchups visible to Referee 2 and enable scoring.'
            : confirmAction === 'reset-stage'
              ? 'This will clear all Semi-Final matches and scores so Referee 1 can generate a fresh draw.'
              : 'This will randomly re-pair the 4 Semi-Finalists.'
        }
        confirmLabel={
          confirmAction === 'start'
            ? 'Start Semi-Finals'
            : confirmAction === 'reset-stage'
              ? 'Reset Draw'
              : 'Reshuffle'
        }
        variant={confirmAction === 'reset-stage' ? 'danger' : 'primary'}
        loading={Boolean(busy)}
        onConfirm={() =>
          confirmAction === 'start'
            ? void handleStart()
            : confirmAction === 'reset-stage'
              ? void handleResetStage()
              : void handleShuffle()
        }
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={Boolean(resetMatchTarget)}
        title={`Reset Match ${resetMatchTarget?.displayId || resetMatchTarget?.id}?`}
        description="This will reset the score to 0 – 0, clear the winner, and set the match status back to Upcoming."
        confirmLabel="Reset Match"
        variant="danger"
        loading={busy === 'reset-match'}
        onConfirm={() => void handleResetMatch()}
        onCancel={() => setResetMatchTarget(null)}
      />
    </AppLayout>
  );
}
