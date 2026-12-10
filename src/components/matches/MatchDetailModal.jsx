import { useState } from 'react';
import { X, ShieldAlert, CheckCircle2 } from 'lucide-react';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import ConfirmDialog from '../common/ConfirmDialog';
import { InlineAlert } from '../common/StateMessage';
import { formatFullDateTime, formatPlayers } from '../../utils/formatters';

export default function MatchDetailModal({
  match,
  allowCorrection = false,
  onClose,
  onSaveCorrection,
}) {
  const [scoreA, setScoreA] = useState(() => match?.scoreA ?? 0);
  const [scoreB, setScoreB] = useState(() => match?.scoreB ?? 0);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');

  if (!match) return null;

  const canEdit =
    allowCorrection && (match.status === 'Completed' || match.status === 'Live');

  const handleValidateAndPrompt = (e) => {
    e.preventDefault();
    setError('');
    const numA = Number(scoreA);
    const numB = Number(scoreB);
    if (!Number.isInteger(numA) || !Number.isInteger(numB) || numA < 0 || numB < 0) {
      setError('Scores must be non-negative whole numbers.');
      return;
    }
    if (match.status === 'Completed' && numA === numB) {
      setError('A completed match cannot end with tied scores.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    setSaving(true);
    setError('');
    try {
      await onSaveCorrection(match.id, {
        scoreA: Number(scoreA),
        scoreB: Number(scoreB),
      });
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to update match score.');
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-semibold text-[#1D1D1F]">
                Match {match.id}
              </span>
              <StatusBadge status={match.status} size="md" />
            </div>
            <p className="mt-1 text-xs text-[#6E6E73]">
              Round {match.round} • Court {match.courtId} • Last updated{' '}
              {formatFullDateTime(match.lastUpdated)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
            aria-label="Close match details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleValidateAndPrompt} className="mt-5 space-y-4">
          {error && <InlineAlert type="error" message={error} />}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-neutral-200/80 bg-[#FBFBFD] p-4">
              <div className="text-xs font-medium text-[#86868B]">Team A</div>
              <div className="mt-0.5 text-base font-semibold text-[#1D1D1F]">
                {match.teamA?.name}
              </div>
              <div className="text-xs text-[#6E6E73]">
                {formatPlayers(match.teamA)}
              </div>
              <div className="mt-3">
                <label
                  htmlFor="admin-score-a"
                  className="block text-xs font-medium text-[#6E6E73]"
                >
                  Score
                </label>
                {canEdit ? (
                  <input
                    id="admin-score-a"
                    type="number"
                    min={0}
                    step={1}
                    value={scoreA}
                    onChange={(e) =>
                      setScoreA(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xl font-bold text-[#1D1D1F] tabular-nums focus:border-[#2563EB] focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 text-2xl font-bold text-[#1D1D1F] tabular-nums">
                    {match.scoreA}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200/80 bg-[#FBFBFD] p-4">
              <div className="text-xs font-medium text-[#86868B]">Team B</div>
              <div className="mt-0.5 text-base font-semibold text-[#1D1D1F]">
                {match.teamB?.name}
              </div>
              <div className="text-xs text-[#6E6E73]">
                {formatPlayers(match.teamB)}
              </div>
              <div className="mt-3">
                <label
                  htmlFor="admin-score-b"
                  className="block text-xs font-medium text-[#6E6E73]"
                >
                  Score
                </label>
                {canEdit ? (
                  <input
                    id="admin-score-b"
                    type="number"
                    min={0}
                    step={1}
                    value={scoreB}
                    onChange={(e) =>
                      setScoreB(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xl font-bold text-[#1D1D1F] tabular-nums focus:border-[#2563EB] focus:outline-none"
                  />
                ) : (
                  <div className="mt-1 text-2xl font-bold text-[#1D1D1F] tabular-nums">
                    {match.scoreB}
                  </div>
                )}
              </div>
            </div>
          </div>

          {match.winner && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Winner: <strong>{match.winner.name}</strong> ({formatPlayers(match.winner)})
              </span>
            </div>
          )}

          {match.status === 'Completed' && !allowCorrection && (
            <div className="flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-[#6E6E73]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-neutral-500" />
              <span>
                Score correction for completed matches is currently disabled in Tournament Settings.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-neutral-100 pt-4">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {canEdit && (
              <Button type="submit" variant="primary">
                Save Score Correction
              </Button>
            )}
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm score correction"
        description={`Update ${match.id} (${match.teamA?.name} vs ${match.teamB?.name}) to ${scoreA} – ${scoreB}? This will immediately update tournament standings.`}
        confirmLabel="Apply correction"
        loading={saving}
        onConfirm={handleConfirmSave}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
