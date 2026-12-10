import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Trophy,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import Card from '../components/common/Card';
import StatusBadge from '../components/common/StatusBadge';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable';
import QuarterFinalsSection from '../components/tournament/QuarterFinalsSection';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common/StateMessage';
import {
  getPublicScoreboard,
  subscribeToScoreboard,
} from '../services/publicScoreboardService';
import { formatPlayers, formatTimestamp } from '../utils/formatters';

export default function LiveScoreboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [playerQuery, setPlayerQuery] = useState('');

  const loadScoreboard = useCallback(async (isBackground = false) => {
    if (isBackground) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const result = await getPublicScoreboard();
      setData(result);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load live scoreboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (active) {
        void loadScoreboard(false);
      }
    });

    const unsubscribe = subscribeToScoreboard(() => {
      if (active) {
        void loadScoreboard(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadScoreboard]);

  const playerMatches = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    const allMatches = data?.allMatches || [];
    if (!q) return [];

    const statusPriority = { Live: 0, Upcoming: 1, Completed: 2 };

    return allMatches
      .filter((m) => {
        const haystack = [
          m.teamA?.name,
          m.teamA?.player1,
          m.teamA?.player2,
          m.teamA?.players,
          m.teamB?.name,
          m.teamB?.player1,
          m.teamB?.player2,
          m.teamB?.players,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort(
        (a, b) =>
          (statusPriority[a.status] ?? 3) - (statusPriority[b.status] ?? 3) ||
          a.round - b.round
      );
  }, [data, playerQuery]);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F]">
      {/* Presentation Header */}
      <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <BrandLogo subtitle={data?.venue || 'Main Indoor Sports Complex'} />
            <div className="hidden h-7 w-px bg-neutral-200 sm:block" />
            <div className="hidden sm:block">
              <h1 className="text-base font-semibold tracking-tight text-[#1D1D1F] lg:text-lg">
                {data?.tournamentName || 'Badminton Showdown 2026'}
              </h1>
              <p className="text-xs text-[#6E6E73]">
                {data?.subtitle || 'Official Live Tournament Board'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {data && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-orange-200/90 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
                <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
                <span>{data.liveCount} LIVE</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => loadScoreboard(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-[#424245] transition hover:bg-neutral-50"
              title="Connected to live updates — click to refresh manually"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`}
              />
              <span className="hidden sm:inline">
                {data?.lastSyncedAt
                  ? `Live • ${formatTimestamp(data.lastSyncedAt)}`
                  : 'Realtime'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {loading && !data ? (
          <LoadingState message="Connecting to live tournament feed..." />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={() => loadScoreboard(false)} />
        ) : (
          <div className="space-y-8">
            {/* 1. Find Your Court & Match (Top Search) */}
            <section>
              <Card padding="p-5 sm:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#2563EB]" />
                      <h2 className="text-base font-semibold text-[#1D1D1F]">
                        Find Your Court &amp; Match
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-[#6E6E73] sm:text-sm">
                      Enter your player name or team name to check which court your match is on.
                    </p>
                  </div>

                  <div className="relative w-full md:w-80">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="search"
                      value={playerQuery}
                      onChange={(e) => setPlayerQuery(e.target.value)}
                      placeholder="Type your name (e.g. Khanjan)..."
                      aria-label="Search player or team court"
                      className="h-11 w-full rounded-xl border border-neutral-200 bg-[#FBFBFD] pr-4 pl-10 text-sm text-[#1D1D1F] placeholder:text-neutral-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {playerQuery.trim() !== '' && (
                  <div className="mt-5 border-t border-neutral-100 pt-4">
                    {playerMatches.length === 0 ? (
                      <p className="text-sm text-[#6E6E73]">
                        No matches found for &ldquo;{playerQuery.trim()}&rdquo;. Check spelling or search by team number.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {playerMatches.map((m) => (
                          <div
                            key={m.id}
                            className="flex flex-col justify-between rounded-xl border border-neutral-200/90 bg-[#FBFBFD] p-4"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white">
                                  <MapPin className="h-3 w-3" />
                                  Court {m.courtId}
                                </span>
                                <StatusBadge status={m.status} />
                              </div>

                              <div className="mt-2.5 text-xs font-semibold text-[#86868B]">
                                {m.displayId || m.id} • Round {m.round}
                              </div>
                              <div className="mt-1 text-sm font-semibold text-[#1D1D1F]">
                                {m.teamA?.name} vs {m.teamB?.name}
                              </div>
                              <div className="mt-0.5 text-xs text-[#6E6E73]">
                                {formatPlayers(m.teamA)} • {formatPlayers(m.teamB)}
                              </div>
                            </div>

                            {m.status !== 'Upcoming' && (
                              <div className="mt-3 flex items-center justify-between border-t border-neutral-200/70 pt-2.5 text-xs">
                                <span className="text-[#6E6E73]">Score</span>
                                <span className="font-bold text-[#1D1D1F] tabular-nums">
                                  {m.scoreA} – {m.scoreB}
                                </span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </section>

            {/* 2. Three Active Court Sections */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radio className="h-4 w-4 text-orange-500" />
                  <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] lg:text-lg">
                    Active Courts
                  </h2>
                </div>
                <span className="text-xs font-medium text-[#6E6E73]">
                  {data.completedCount} of {data.totalMatches} matches completed
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {data.courts.map((court) => {
                  const match = court.currentMatch;
                  const isLive = match?.status === 'Live';

                  return (
                    <Card
                      key={court.courtId}
                      padding="p-6"
                      className={`flex flex-col justify-between ${
                        isLive
                          ? 'border-orange-300/90 ring-2 ring-orange-500/10'
                          : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5">
                          <div>
                            <div className="text-lg font-semibold text-[#1D1D1F]">
                              {court.courtName}
                            </div>
                            {match && (
                              <div className="text-xs font-medium text-[#6E6E73]">
                                Match {match.displayId || match.id} • Round {match.round}
                              </div>
                            )}
                          </div>
                          {match ? (
                            <StatusBadge status={match.status} size="md" />
                          ) : (
                            <StatusBadge status="Upcoming" size="md" />
                          )}
                        </div>

                        {match ? (
                          <div className="mt-5 space-y-3">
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
                                className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3.5 ${
                                  side.isWinner
                                    ? 'border-emerald-200 bg-emerald-50/50'
                                    : 'border-neutral-100 bg-[#FBFBFD]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-lg font-semibold text-[#1D1D1F] xl:text-xl">
                                    {side.team?.name}
                                  </div>
                                  <div className="truncate text-sm text-[#6E6E73]">
                                    {formatPlayers(side.team)}
                                  </div>
                                </div>
                                <div className="shrink-0 text-4xl font-bold tracking-tight text-[#1D1D1F] tabular-nums xl:text-5xl">
                                  {side.score}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-6 rounded-xl border border-dashed border-neutral-200 py-10 text-center text-sm text-[#6E6E73]">
                            Court idle
                          </div>
                        )}
                      </div>

                      {court.nextMatch && match?.id !== court.nextMatch.id && (
                        <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-[#6E6E73]">
                          <span className="font-medium text-[#86868B]">Next up:</span>
                          <span className="truncate font-medium text-[#1D1D1F]">
                            {court.nextMatch.displayId || court.nextMatch.id} •{' '}
                            {court.nextMatch.teamA?.name} vs {court.nextMatch.teamB?.name}
                          </span>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* 3. Court-Wise Upcoming Matches (3 Boxes) */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] lg:text-lg">
                    Upcoming Matches by Court
                  </h2>
                </div>
                <span className="text-xs text-[#6E6E73]">
                  Next scheduled matches per court
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {(data.courtUpcoming || []).map((court) => (
                  <Card key={court.courtId} padding="p-5">
                    <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                      <span className="text-base font-semibold text-[#1D1D1F]">
                        {court.courtName}
                      </span>
                      <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-[#6E6E73]">
                        {court.totalUpcoming} upcoming
                      </span>
                    </div>

                    {court.nextMatch ? (
                      <div className="mt-4 space-y-3">
                        {/* Highlighted Next Match */}
                        <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold tracking-wide text-[#2563EB] uppercase">
                              Next Up • {court.nextMatch.displayId || court.nextMatch.id} • Round{' '}
                              {court.nextMatch.round}
                            </span>
                            <StatusBadge status={court.nextMatch.status} />
                          </div>
                          <div className="mt-2 text-sm font-semibold text-[#1D1D1F]">
                            {court.nextMatch.teamA?.name} vs {court.nextMatch.teamB?.name}
                          </div>
                          <div className="mt-0.5 text-xs text-[#6E6E73]">
                            {formatPlayers(court.nextMatch.teamA)} •{' '}
                            {formatPlayers(court.nextMatch.teamB)}
                          </div>
                        </div>

                        {/* Remaining Queue */}
                        {court.queue.length > 0 && (
                          <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-100 bg-[#FBFBFD]">
                            {court.queue.map((m) => (
                              <div key={m.id} className="px-3 py-2.5">
                                <div className="flex items-center justify-between text-[11px] font-semibold text-[#86868B]">
                                  <span>
                                    {m.displayId || m.id} • Round {m.round}
                                  </span>
                                  <span>Upcoming</span>
                                </div>
                                <div className="mt-0.5 truncate text-xs font-semibold text-[#1D1D1F]">
                                  {m.teamA?.name} vs {m.teamB?.name}
                                </div>
                                <div className="truncate text-[11px] text-[#6E6E73]">
                                  {formatPlayers(m.teamA)} • {formatPlayers(m.teamB)}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-4 rounded-xl border border-dashed border-neutral-200 py-8 text-center text-xs text-[#6E6E73]">
                        No upcoming matches remaining on {court.courtName}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </section>

            {/* 4. Group Standings (A-D) & Quarter-Finals */}
            <QuarterFinalsSection quarterFinals={data.quarterFinals} />

            {/* 5. Recently Completed + Tournament Standings */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <section className="xl:col-span-5">
                <div className="mb-3 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-base font-semibold text-[#1D1D1F]">
                    Recently Completed
                  </h2>
                </div>

                {data.recentCompleted.length === 0 ? (
                  <EmptyState
                    title="No completed matches yet"
                    description="Final match results will appear here."
                  />
                ) : (
                  <Card padding="p-0" className="divide-y divide-neutral-100 overflow-hidden">
                    {data.recentCompleted.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#86868B]">
                            {m.displayId || m.id} • Court {m.courtId}
                          </div>
                          <div className="mt-0.5 truncate text-sm font-semibold text-[#1D1D1F]">
                            {m.teamA?.name} vs {m.teamB?.name}
                          </div>
                          <div className="truncate text-xs font-medium text-emerald-700">
                            Winner: {m.winner?.name} ({formatPlayers(m.winner)})
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-base font-bold text-[#1D1D1F] tabular-nums">
                            {m.scoreA} – {m.scoreB}
                          </div>
                          <div className="text-[11px] text-[#86868B]">
                            {formatTimestamp(m.lastUpdated)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </Card>
                )}
              </section>

              <section className="xl:col-span-7">
                <div className="mb-3 flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-base font-semibold text-[#1D1D1F]">
                    Tournament Standings
                  </h2>
                </div>
                <LeaderboardTable entries={data.leaderboard} />
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
