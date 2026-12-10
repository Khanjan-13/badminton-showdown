import { useState } from 'react';
import {
  CheckCircle2,
  Pencil,
  RotateCcw,
  Save,
  Trophy,
} from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import ConfirmDialog from '../common/ConfirmDialog';
import ScoreControlCard from './ScoreControlCard';
import { InlineAlert } from '../common/StateMessage';
import { formatPlayers } from '../../utils/formatters';

export default function MatchScoringConsole({
  match,
  canReset = false,
  onSaveScore,
  onCompleteMatch,
  onResetMatch,
  onMatchUpdated,
}) {
  const [scoreA, setScoreA] = useState(() => Number(match.scoreA) || 0);
  const [scoreB, setScoreB] = useState(() => Number(match.scoreB) || 0);
  const [isEditingCompleted, setIsEditingCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isCompleted = match.status === 'Completed';
  const controlsDisabled = (isCompleted && !isEditingCompleted) || saving || completing || resetting;

  const hasUnsavedChanges =
    (!isCompleted || isEditingCompleted) &&
    (scoreA !== Number(match.scoreA) || scoreB !== Number(match.scoreB));

  const projectedWinner =
    scoreA > scoreB ? match.teamA : scoreB > scoreA ? match.teamB : null;

  const handleSaveScore = async () => {
    if (isCompleted && scoreA === scoreB) {
      setActionError('A completed match cannot end with tied scores.');
      return;
    }
    setSaving(true);
    setActionError('');
    setSuccessMsg('');
    try {
      const updated = await onSaveScore(match, { scoreA, scoreB });
      if (updated) {
        onMatchUpdated?.(updated);
        setScoreA(updated.scoreA);
        setScoreB(updated.scoreB);
        setSuccessMsg(
          `Score saved for ${updated.displayId || updated.id} (${updated.scoreA} – ${updated.scoreB}).`
        );
      } else {
        setSuccessMsg(
          `Score saved for ${match.displayId || match.id} (${scoreA} – ${scoreB}).`
        );
      }
      if (isCompleted) {
        setIsEditingCompleted(false);
      }
    } catch (err) {
      setActionError(err.message || 'Failed to save score.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestComplete = () => {
    setActionError('');
    setSuccessMsg('');
    if (scoreA === scoreB) {
      setActionError(
        'Cannot complete a match with tied scores. Please record the winning point first.'
      );
      return;
    }
    setConfirmCompleteOpen(true);
  };

  const handleConfirmComplete = async () => {
    setCompleting(true);
    setActionError('');
    try {
      const completed = await onCompleteMatch(match, { scoreA, scoreB });
      if (completed) {
        onMatchUpdated?.(completed);
        setScoreA(completed.scoreA);
        setScoreB(completed.scoreB);
        setSuccessMsg(
          `Match ${completed.displayId || completed.id} saved. Winner: ${completed.winner?.name || 'Recorded'}.`
        );
      } else {
        setSuccessMsg(`Match ${match.displayId || match.id} completed.`);
      }
      setIsEditingCompleted(false);
      setConfirmCompleteOpen(false);
    } catch (err) {
      setActionError(err.message || 'Failed to complete match.');
      setConfirmCompleteOpen(false);
    } finally {
      setCompleting(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!onResetMatch) return;
    setResetting(true);
    setActionError('');
    setSuccessMsg('');
    try {
      const resetResult = await onResetMatch(match);
      if (resetResult) {
        onMatchUpdated?.(resetResult);
        setScoreA(resetResult.scoreA ?? 0);
        setScoreB(resetResult.scoreB ?? 0);
      } else {
        setScoreA(0);
        setScoreB(0);
      }
      setIsEditingCompleted(false);
      setConfirmResetOpen(false);
      setSuccessMsg(
        `Match ${match.displayId || match.id} reset to 0 – 0 (Upcoming).`
      );
    } catch (err) {
      setActionError(err.message || 'Failed to reset match.');
      setConfirmResetOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <>
      {actionError && (
        <InlineAlert
          type="error"
          message={actionError}
          onDismiss={() => setActionError('')}
        />
      )}
      {successMsg && (
        <InlineAlert
          type="success"
          message={successMsg}
          onDismiss={() => setSuccessMsg('')}
        />
      )}

      {isCompleted && (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-emerald-900">
                Match Completed • Winner: {match.winner?.name}
              </div>
              <div className="text-xs text-emerald-700">
                {formatPlayers(match.winner)} • Final Score: {match.scoreA} –{' '}
                {match.scoreB}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={isEditingCompleted ? 'outline' : 'secondary'}
              size="sm"
              onClick={() => {
                if (isEditingCompleted) {
                  setScoreA(Number(match.scoreA) || 0);
                  setScoreB(Number(match.scoreB) || 0);
                }
                setIsEditingCompleted((prev) => !prev);
                setActionError('');
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              {isEditingCompleted ? 'Cancel Edit' : 'Edit Match Score'}
            </Button>

            {canReset && onResetMatch && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmResetOpen(true)}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Match
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Mobile-First Single-Game Scoreboard Controls */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ScoreControlCard
          label="Team A"
          team={match.teamA}
          score={scoreA}
          isWinner={
            isCompleted &&
            !isEditingCompleted &&
            match.winnerId != null &&
            String(match.winnerId) === String(match.teamAId)
          }
          disabled={controlsDisabled}
          onIncrement={() => setScoreA((s) => Math.max(0, s + 1))}
          onDecrement={() => setScoreA((s) => Math.max(0, s - 1))}
        />

        <ScoreControlCard
          label="Team B"
          team={match.teamB}
          score={scoreB}
          isWinner={
            isCompleted &&
            !isEditingCompleted &&
            match.winnerId != null &&
            String(match.winnerId) === String(match.teamBId)
          }
          disabled={controlsDisabled}
          onIncrement={() => setScoreB((s) => Math.max(0, s + 1))}
          onDecrement={() => setScoreB((s) => Math.max(0, s - 1))}
        />
      </div>

      {/* Action Bar */}
      {(!isCompleted || isEditingCompleted) && (
        <Card padding="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-[#6E6E73]">
              {hasUnsavedChanges ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-orange-500" />
                  <span className="font-medium text-orange-700">
                    Unsaved score changes ({scoreA} – {scoreB})
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>
                    {isEditingCompleted
                      ? 'Editing completed match — adjust score and save'
                      : 'Scores synced with tournament server'}
                  </span>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:flex sm:items-center">
              {canReset && onResetMatch && (match.status !== 'Upcoming' || scoreA > 0 || scoreB > 0) && (
                <Button
                  variant="outline"
                  size="xl"
                  disabled={saving || completing || resetting}
                  onClick={() => setConfirmResetOpen(true)}
                  className="w-full border-red-200 text-red-700 hover:bg-red-50 sm:w-auto"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Match
                </Button>
              )}

              <Button
                variant="outline"
                size="xl"
                loading={saving}
                disabled={completing || resetting}
                onClick={handleSaveScore}
                className="w-full sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {isEditingCompleted ? 'Save Updated Score' : 'Save Score'}
              </Button>

              {!isCompleted && (
                <Button
                  variant="success"
                  size="xl"
                  loading={completing}
                  disabled={saving || resetting}
                  onClick={handleRequestComplete}
                  className="w-full sm:w-auto"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Match
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={confirmCompleteOpen}
        title={`Complete Match ${match.displayId || match.id}?`}
        description={
          projectedWinner
            ? `Final score ${scoreA} – ${scoreB}. ${projectedWinner.name} (${formatPlayers(projectedWinner)}) will be recorded as the winner.`
            : 'Confirm completing this match.'
        }
        confirmLabel="Complete Match"
        variant="success"
        loading={completing}
        onConfirm={handleConfirmComplete}
        onCancel={() => setConfirmCompleteOpen(false)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title={`Reset Match ${match.displayId || match.id}?`}
        description="This will reset the score to 0 – 0, clear the winner, and set the match status back to Upcoming."
        confirmLabel="Reset Match"
        variant="danger"
        loading={resetting}
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </>
  );
}
