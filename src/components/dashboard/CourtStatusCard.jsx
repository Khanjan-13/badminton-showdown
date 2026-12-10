import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import { formatPlayers, formatTimestamp } from '../../utils/formatters';

export default function CourtStatusCard({ court, onOpenMatch, large = false }) {
  const match = court.currentMatch;

  return (
    <Card
      padding={large ? 'p-6' : 'p-5'}
      className={`flex flex-col justify-between transition ${
        match?.status === 'Live'
          ? 'border-orange-200/90 ring-1 ring-orange-500/10'
          : 'hover:border-neutral-300'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#1D1D1F]">
              {court.courtName}
            </span>
            {match && (
              <span className="text-xs font-medium text-[#86868B]">
                • {match.displayId || match.id} • Round {match.round}
              </span>
            )}
          </div>
          {match ? (
            <StatusBadge status={match.status} size={large ? 'md' : 'sm'} />
          ) : (
            <StatusBadge status="Upcoming" size="sm" />
          )}
        </div>

        {match ? (
          <div className="mt-4 space-y-2.5">
            {[
              {
                team: match.teamA,
                score: match.scoreA,
                isWinner:
                  match.winnerId != null &&
                  String(match.winnerId) === String(match.teamAId),
              },
              {
                team: match.teamB,
                score: match.scoreB,
                isWinner:
                  match.winnerId != null &&
                  String(match.winnerId) === String(match.teamBId),
              },
            ].map((side, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                  side.isWinner
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-neutral-100 bg-[#FBFBFD]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`truncate font-semibold text-[#1D1D1F] ${
                        large ? 'text-base' : 'text-sm'
                      }`}
                    >
                      {side.team?.name || 'TBD'}
                    </span>
                    {side.isWinner && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        WIN
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs text-[#6E6E73]">
                    {formatPlayers(side.team)}
                  </div>
                </div>
                <div
                  className={`font-bold text-[#1D1D1F] tabular-nums ${
                    large ? 'text-3xl' : 'text-2xl'
                  }`}
                >
                  {side.score}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-neutral-200 py-8 text-center text-sm text-[#6E6E73]">
            No match scheduled on this court
          </div>
        )}
      </div>

      {match && (
        <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-[#86868B]">
          <span>Updated {formatTimestamp(match.lastUpdated)}</span>
          {onOpenMatch && (
            <button
              type="button"
              onClick={() => onOpenMatch(match)}
              className="font-medium text-[#2563EB] hover:underline"
            >
              View match
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
