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

export default function QuarterFinals() {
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
      await knockoutService.shuffleQuarterFinals();
      setFeedback(
        'Quarter-Final draw shuffled: 4 teams (2 matches) on Court 1 and 4 teams (2 matches) on Court 2.'
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to shuffle Quarter-Finals.');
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
      await knockoutService.startQuarterFinals();
      setFeedback(
        'Quarter-Finals started! Court 1 and Court 2 matches are now visible to all referees.'
      );
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to start Quarter-Finals.');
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
      await knockoutService.resetKnockoutStage('quarter_final');
      setFeedback('Quarter-Final draw cleared. You can shuffle a fresh draw.');
      await refresh();
    } catch (err) {
      setActionError(err.message || 'Unable to reset Quarter-Finals.');
    } finally {
      setBusy('');
      setConfirmAction(null);
    }
  };

  return (
    <AppLayout>
      <PageHeader
        title="Quarter-Finals"
        description="Held on Court 1 & Court 2 only (4 teams / 2 matches per court). Top 2 winners per court advance to Semi-Finals."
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
            <Link to={`${basePath}/semi-finals`}>
              <Button variant="outline" size="sm">
                Semi-Finals
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            {canManage && state?.qfMatches?.length > 0 && (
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

      {state?.tablesMissing && (
        <div className="mb-4">
          <InlineAlert
            type="error"
            message="Supabase knockout tables (quarter_final_matches, semi_final_matches, final_matches) are not created yet. Run frontend/supabase/knockouts.sql in Supabase SQL Editor."
          />
        </div>
      )}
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
        <LoadingState message="Loading Quarter-Final qualifiers and courts..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          {/* Group Qualifiers Preview */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1D1D1F]">
                Qualified Teams (Top 2 from Groups A–D)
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

          {/* Controls for Referee 1 (Khanjan) / Admin */}
          {canManage && state.overview.groupStageComplete && !state.qfStarted && (
            <Card padding="p-5" className="border-blue-200/80 bg-blue-50/30">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#1D1D1F]">
                    Referee 1 Quarter-Final Controls
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6E6E73]">
                    Shuffle the 8 qualified teams randomly across Court 1 and Court 2, then click Start Quarter-Finals to publish matches to Referee 2.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="outline"
                    size="md"
                    loading={busy === 'shuffle'}
                    disabled={busy === 'start'}
                    onClick={() =>
                      state.qfMatches.length > 0
                        ? setConfirmAction('shuffle')
                        : void handleShuffle()
                    }
                  >
                    <Shuffle className="h-4 w-4" />
                    {state.qfMatches.length > 0
                      ? 'Reshuffle Matches'
                      : 'Shuffle Matches'}
                  </Button>

                  {state.qfMatches.length === 4 && (
                    <Button
                      variant="primary"
                      size="md"
                      loading={busy === 'start'}
                      disabled={busy === 'shuffle'}
                      onClick={() => setConfirmAction('start')}
                    >
                      <Play className="h-4 w-4" />
                      Start Quarter-Finals
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Matches Display */}
          {!state.overview.groupStageComplete ? (
            <WaitingForHostCard
              title="Group Stage Still In Progress"
              description="Quarter-Finals will unlock once all Group Stage matches are completed."
            />
          ) : !state.qfStarted && !canManage ? (
            <WaitingForHostCard
              title="Waiting for Referee 1 (Khanjan)"
              description="Referee 1 (Khanjan) has permission to shuffle and start the Quarter-Finals. Once started, all Court 1 and Court 2 players and matches will appear here automatically."
            />
          ) : state.qfMatches.length === 0 ? (
            <WaitingForHostCard
              title="Quarter-Final Draw Not Generated Yet"
              description="Click 'Shuffle Matches' above to randomly assign 4 teams (2 matches) to Court 1 and 4 teams (2 matches) to Court 2."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {[
                { courtNum: 1, matches: state.qfCourt1 },
                { courtNum: 2, matches: state.qfCourt2 },
              ].map((courtGroup) => (
                <div key={courtGroup.courtNum} className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-neutral-200/80 bg-white px-4 py-3">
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
                        stageStarted={state.qfStarted}
                        canScore={canScoreMatch(match)}
                        canReset={canManage}
                        scoringUrl={`${basePath}/knockout-scoring/quarter_final/${match.id}`}
                        onResetMatch={setResetMatchTarget}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'start'
            ? 'Start Quarter-Finals?'
            : confirmAction === 'reset-stage'
              ? 'Reset Quarter-Final Draw?'
              : 'Reshuffle Quarter-Final Matches?'
        }
        description={
          confirmAction === 'start'
            ? 'This will make the Quarter-Final matchups visible to Referee 2 and enable scoring on Court 1 and Court 2.'
            : confirmAction === 'reset-stage'
              ? 'This will clear all Quarter-Final matches and scores so Referee 1 can generate a fresh draw.'
              : 'This will randomly reassign the 8 qualified teams across Court 1 and Court 2.'
        }
        confirmLabel={
          confirmAction === 'start'
            ? 'Start Quarter-Finals'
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
