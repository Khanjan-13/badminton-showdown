import { useCallback, useState } from 'react';
import { Save } from 'lucide-react';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  ErrorState,
  InlineAlert,
  LoadingState,
} from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';

function SettingsForm({ initialSettings, onSaved }) {
  const [form, setForm] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');
    if (!form.tournamentName?.trim()) {
      setError('Tournament name cannot be empty.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    setSaving(true);
    setError('');
    try {
      const updated = await tournamentService.updateSettings({
        tournamentName: form.tournamentName.trim(),
        subtitle: form.subtitle.trim(),
        venue: form.venue.trim(),
        scoringRuleLabel: form.scoringRuleLabel.trim(),
        scoringRuleNote: form.scoringRuleNote.trim(),
        allowScoreCorrection: Boolean(form.allowScoreCorrection),
        publicRefreshIntervalSec: Number(form.publicRefreshIntervalSec) || 5,
      });
      setForm(updated);
      onSaved(updated);
      setSuccess('Tournament settings saved successfully.');
    } catch (err) {
      setError(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="max-w-3xl space-y-5">
        {error && (
          <InlineAlert type="error" message={error} onDismiss={() => setError('')} />
        )}
        {success && (
          <InlineAlert
            type="success"
            message={success}
            onDismiss={() => setSuccess('')}
          />
        )}

        <Card padding="p-6" className="space-y-4">
          <h2 className="text-base font-semibold text-[#1D1D1F]">
            General Information
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#424245]">
                Tournament Name
              </label>
              <input
                type="text"
                value={form.tournamentName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, tournamentName: e.target.value }))
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-[#FBFBFD] px-3 text-sm text-[#1D1D1F] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#424245]">
                Subtitle / Division
              </label>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, subtitle: e.target.value }))
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-[#FBFBFD] px-3 text-sm text-[#1D1D1F] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#424245]">
                Venue
              </label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, venue: e.target.value }))
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-[#FBFBFD] px-3 text-sm text-[#1D1D1F] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </Card>

        <Card padding="p-6" className="space-y-4">
          <h2 className="text-base font-semibold text-[#1D1D1F]">
            Match Rules &amp; Controls
          </h2>

          <div>
            <label className="block text-xs font-medium text-[#424245]">
              Scoring Format Summary
            </label>
            <input
              type="text"
              value={form.scoringRuleLabel}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, scoringRuleLabel: e.target.value }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-[#FBFBFD] px-3 text-sm text-[#1D1D1F] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#424245]">
              Referee Scoring Rule Note
            </label>
            <textarea
              rows={3}
              value={form.scoringRuleNote}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, scoringRuleNote: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#FBFBFD] p-3 text-sm text-[#1D1D1F] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-neutral-200/80 bg-[#FBFBFD] px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-[#1D1D1F]">
                Allow Admin Score Correction
              </div>
              <div className="text-xs text-[#6E6E73]">
                Permit administrators to adjust scores on completed matches.
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.allowScoreCorrection)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  allowScoreCorrection: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-neutral-300 text-[#2563EB] focus:ring-[#2563EB]"
            />
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="lg">
            <Save className="h-4 w-4" />
            Save Settings
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="Save tournament settings?"
        description="These configuration changes will apply across the Admin dashboard, Referee screens, and Public Live Scoreboard."
        confirmLabel="Save changes"
        loading={saving}
        onConfirm={handleConfirmSave}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}

export default function Settings() {
  const fetcher = useCallback(() => tournamentService.getSettings(), []);
  const { data: settings, setData, loading, error, reload } =
    useAsyncData(fetcher);

  return (
    <AppLayout tournamentName={settings?.tournamentName}>
      <PageHeader
        title="Tournament Settings"
        description="Configure tournament metadata, scoring guidance, and admin permissions."
      />

      {loading ? (
        <LoadingState message="Loading tournament configuration..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : settings ? (
        <SettingsForm initialSettings={settings} onSaved={setData} />
      ) : null}
    </AppLayout>
  );
}
