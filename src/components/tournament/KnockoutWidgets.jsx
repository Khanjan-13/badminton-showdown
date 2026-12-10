import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Pencil, RotateCcw, Trophy } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import { formatPlayers } from '../../utils/formatters';

export function KnockoutMatchCard({
  match,
  canScore,
  canReset = false,
  stageStarted = true,
  scoringUrl,
  onResetMatch,
}) {
  const isCompleted = match.status === 'Completed';
  const hasProgress =
    match.status !== 'Upcoming' ||
    Number(match.scoreA) > 0 ||
    Number(match.scoreB) > 0;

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
          {!stageStarted && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
              Draft (Not Started)
            </span>
          )}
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

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5">
        {isCompleted ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <Trophy className="h-3.5 w-3.5" />
            Winner: {match.winner?.name || 'Recorded'}
          </span>
        ) : (
          <span className="text-xs text-[#86868B]">
            {!stageStarted
              ? 'Click Start to publish & begin scoring'
              : canScore
                ? 'Ready for scoring'
                : `Court ${match.courtId} referee only`}
          </span>
        )}

        {stageStarted && (
          <div className="flex items-center gap-2">
            {canReset && hasProgress && onResetMatch && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onResetMatch(match)}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}

            {canScore && scoringUrl ? (
              <Link to={scoringUrl}>
                <Button variant={isCompleted ? 'outline' : 'primary'} size="sm">
                  {isCompleted ? (
                    <>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Score
                    </>
                  ) : (
                    <>
                      Open Scoring
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </Link>
            ) : !isCompleted ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#86868B]">
                <Lock className="h-3 w-3" />
                View only
              </span>
            ) : null}
          </div>
        )}
      </div>
    </Card>
  );
}

export function WaitingForHostCard({ title, description }) {
  return (
    <Card padding="p-6" className="text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
        <Lock className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#1D1D1F]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#6E6E73]">
        {description}
      </p>
    </Card>
  );
}
