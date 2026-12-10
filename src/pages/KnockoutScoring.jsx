import { useCallback, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
import * as knockoutService from '../services/knockoutService';
import { formatFullDateTime } from '../utils/formatters';

const STAGE_META = {
  quarter_final: {
    title: 'Quarter-Final',
    routeSlug: 'quarter-finals',
  },
  semi_final: {
    title: 'Semi-Final',
    routeSlug: 'semi-finals',
  },
  final: {
    title: 'Championship Final',
    routeSlug: 'finals',
  },
};

export default function KnockoutScoring() {
  const { stage, matchId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin = user?.role === 'admin';
  const basePath = isAdmin ? '/admin' : '/referee';
  const meta = STAGE_META[stage] || STAGE_META.quarter_final;
  const backPath = `${basePath}/${meta.routeSlug}`;

  const fetcher = useCallback(() => knockoutService.getKnockoutState(), []);
  const { data: state, loading, error, reload, refresh } =
    useAsyncData(fetcher);

  const stageMatches = useMemo(() => {
    if (!state) return [];
    if (stage === 'quarter_final') return state.qfMatches || [];
    if (stage === 'semi_final') return state.sfMatches || [];
    if (stage === 'final') return state.finalMatch ? [state.finalMatch] : [];
    return [];
  }, [state, stage]);

  const activeMatch = useMemo(
    () =>
      stageMatches.find((m) => String(m.id) === String(matchId)) ||
      stageMatches[0] ||
      null,
    [stageMatches, matchId]
  );

  const stageStarted =
    stage === 'quarter_final'
      ? Boolean(state?.qfStarted)
      : stage === 'semi_final'
        ? Boolean(state?.sfStarted)
        : Boolean(state?.finalStarted);

  const isAuthorized =
    !activeMatch ||
    isAdmin ||
    Number(user?.courtId) === Number(activeMatch.courtId);

  const courtMatches = useMemo(
    () =>
      isAdmin
        ? stageMatches
        : stageMatches.filter(
            (m) => Number(m.courtId) === Number(user?.courtId)
          ),
    [stageMatches, isAdmin, user?.courtId]
  );

  const handleSaveScore = async (match, scores) => {
    const nextState = await knockoutService.saveKnockoutMatchScore(match, scores);
    await refresh();
    const list =
      stage === 'quarter_final'
        ? nextState.qfMatches
        : stage === 'semi_final'
          ? nextState.sfMatches
          : nextState.finalMatch
            ? [nextState.finalMatch]
            : [];
    return list.find((m) => String(m.id) === String(match.id)) || null;
  };

  const handleCompleteMatch = async (match, scores) => {
    const nextState = await knockoutService.completeKnockoutMatch(match, scores);
    await refresh();
    const list =
      stage === 'quarter_final'
        ? nextState.qfMatches
        : stage === 'semi_final'
          ? nextState.sfMatches
          : nextState.finalMatch
            ? [nextState.finalMatch]
            : [];
    return list.find((m) => String(m.id) === String(match.id)) || null;
  };

  const handleResetMatch = async (match) => {
    const nextState = await knockoutService.resetKnockoutMatch(match);
    await refresh();
    const list =
      stage === 'quarter_final'
        ? nextState.qfMatches
        : stage === 'semi_final'
          ? nextState.sfMatches
          : nextState.finalMatch
            ? [nextState.finalMatch]
            : [];
    return list.find((m) => String(m.id) === String(match.id)) || null;
  };

  if (!loading && activeMatch && !isAuthorized) {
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
            Match {activeMatch.displayId || activeMatch.id} is assigned to Court{' '}
            {activeMatch.courtId}. You are assigned to Court {user?.courtId}.
          </p>
          <div className="mt-6 flex justify-center">
            <Link to={backPath}>
              <Button variant="primary">Back to {meta.title}</Button>
            </Link>
          </div>
        </Card>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {/* Top Bar matching CourtScoring */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            to={backPath}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#1D1D1F] transition hover:bg-neutral-50"
            aria-label={`Back to ${meta.title}`}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-tight text-[#1D1D1F] sm:text-2xl">
                {activeMatch
                  ? `Court ${activeMatch.courtId} • ${meta.title} Scoring`
                  : `${meta.title} Scoring`}
              </h1>
              {activeMatch && (
                <StatusBadge status={activeMatch.status} size="md" />
              )}
            </div>
            {activeMatch && (
              <p className="mt-0.5 text-xs text-[#6E6E73] sm:text-sm">
                {meta.title} • Match {activeMatch.displayId || activeMatch.id} • Single Game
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
        <LoadingState message={`Loading ${meta.title} scoring console...`} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !activeMatch || !stageStarted ? (
        <EmptyState
          title={`${meta.title} match not started`}
          description="This match is either not started yet or could not be found."
          action={
            <Link to={backPath}>
              <Button variant="outline" size="sm">
                Back to {meta.title}
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Switcher for matches on this court in the current stage */}
          {courtMatches.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {courtMatches.map((m) => {
                const isSelected = String(m.id) === String(activeMatch.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      navigate(`${basePath}/knockout-scoring/${stage}/${m.id}`, {
                        replace: true,
                      })
                    }
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                      isSelected
                        ? 'border-[#2563EB] bg-blue-50/60 text-[#1D1D1F] ring-1 ring-[#2563EB]/20'
                        : 'border-neutral-200 bg-white text-[#424245] hover:bg-neutral-50'
                    }`}
                  >
                    <span className="font-semibold">{m.displayId || m.id}</span>
                    <span className="text-[#86868B]">Court {m.courtId}</span>
                    <StatusBadge status={m.status} />
                  </button>
                );
              })}
            </div>
          )}

          <MatchScoringConsole
            key={activeMatch.id}
            match={activeMatch}
            canReset={knockoutService.canManageKnockoutDraws(user)}
            onSaveScore={handleSaveScore}
            onCompleteMatch={handleCompleteMatch}
            onResetMatch={handleResetMatch}
          />
        </div>
      )}
    </AppLayout>
  );
}
