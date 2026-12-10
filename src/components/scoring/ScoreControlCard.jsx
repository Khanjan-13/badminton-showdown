import { Minus, Plus, Trophy } from 'lucide-react';
import { formatPlayers } from '../../utils/formatters';

export default function ScoreControlCard({
  label,
  team,
  score,
  isWinner = false,
  disabled = false,
  onIncrement,
  onDecrement,
}) {
  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition sm:p-6 ${
        isWinner
          ? 'border-emerald-300 ring-1 ring-emerald-500/15'
          : 'border-neutral-200/90'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wider text-[#86868B] uppercase">
            {label}
          </div>
          <h2 className="mt-1 truncate text-xl font-semibold text-[#1D1D1F]">
            {team?.name || 'TBD'}
          </h2>
          <p className="mt-0.5 truncate text-sm text-[#6E6E73]">
            {formatPlayers(team)}
          </p>
        </div>

        {isWinner && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <Trophy className="h-3.5 w-3.5" />
            Winner
          </span>
        )}
      </div>

      <div className="my-6 flex items-center justify-center rounded-2xl border border-neutral-100 bg-[#FBFBFD] py-6 sm:my-7 sm:py-8">
        <span className="text-6xl font-bold tracking-tight text-[#1D1D1F] tabular-nums sm:text-7xl">
          {score}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onDecrement}
          disabled={disabled || score <= 0}
          aria-label={`Decrease ${team?.name || label} score`}
          className="flex min-h-[60px] items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white text-lg font-semibold text-[#1D1D1F] transition hover:bg-neutral-50 active:scale-[0.99] active:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-5 w-5" />
          <span>1</span>
        </button>

        <button
          type="button"
          onClick={onIncrement}
          disabled={disabled}
          aria-label={`Increase ${team?.name || label} score`}
          className="flex min-h-[60px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-lg font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] active:scale-[0.99] active:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-blue-300"
        >
          <Plus className="h-5 w-5" />
          <span>1</span>
        </button>
      </div>
    </div>
  );
}
