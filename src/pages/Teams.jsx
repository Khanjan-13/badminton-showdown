import { useCallback, useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';

export default function Teams() {
  const fetcher = useCallback(() => tournamentService.getTeams(), []);
  const { data: teamsData, loading, error, reload } = useAsyncData(fetcher);
  const [query, setQuery] = useState('');

  const filteredTeams = useMemo(() => {
    const teams = teamsData || [];
    const q = query.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.player1.toLowerCase().includes(q) ||
        t.player2.toLowerCase().includes(q) ||
        String(t.number).includes(q)
    );
  }, [teamsData, query]);

  return (
    <AppLayout>
      <PageHeader
        title="Teams"
        description="All 15 registered doubles teams and their current match records."
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team or player..."
              className="h-9 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 text-sm text-[#1D1D1F] placeholder:text-neutral-400 focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        }
      />

      {loading ? (
        <LoadingState message="Loading teams roster..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          title="No matching teams"
          description={`No teams or players matched "${query}".`}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTeams.map((team) => (
            <Card
              key={team.id}
              padding="p-5"
              className="flex flex-col justify-between transition hover:border-neutral-300"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-[#424245] tabular-nums">
                      #{String(team.number).padStart(2, '0')}
                    </span>
                    {team.group && (
                      <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#2563EB]">
                        Group {team.group}
                      </span>
                    )}
                  </div>
                  <Users className="h-4 w-4 text-neutral-400" />
                </div>

                <h2 className="mt-3 text-lg font-semibold text-[#1D1D1F]">
                  {team.name}
                </h2>

                <div className="mt-3 space-y-1.5 rounded-xl border border-neutral-100 bg-[#FBFBFD] p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#86868B]">Player 1</span>
                    <span className="font-medium text-[#1D1D1F]">
                      {team.player1}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#86868B]">Player 2</span>
                    <span className="font-medium text-[#1D1D1F]">
                      {team.player2}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 divide-x divide-neutral-100 border-t border-neutral-100 pt-3 text-center">
                <div>
                  <div className="text-[11px] text-[#86868B]">Played</div>
                  <div className="mt-0.5 text-base font-semibold text-[#1D1D1F] tabular-nums">
                    {team.matchesPlayed}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#86868B]">Wins</div>
                  <div className="mt-0.5 text-base font-semibold text-emerald-700 tabular-nums">
                    {team.wins}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#86868B]">Losses</div>
                  <div className="mt-0.5 text-base font-semibold text-[#6E6E73] tabular-nums">
                    {team.losses}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
