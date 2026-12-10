import { useState } from 'react';
import { CheckCircle2, Lock, Save, Trophy, X } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import ConfirmDialog from '../common/ConfirmDialog';
import ScoreControlCard from '../scoring/ScoreControlCard';
import { InlineAlert } from '../common/StateMessage';
import { formatPlayers } from '../../utils/formatters';

export function KnockoutScoreModal({ match, onClose, onSaved, onCompleted }) {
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

export function KnockoutMatchCard({
  match,
  canScore,
  stageStarted = true,
  onOpenScore,
}) {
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

      <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5">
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

        {!isCompleted &&
          stageStarted &&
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
