import { supabasePublic } from '../lib/supabasePublicClient';
import { INITIAL_MATCHES, INITIAL_SETTINGS, INITIAL_TEAMS } from '../data/mockData';
import {
  buildCourtSnapshots,
  buildCourtUpcoming,
  buildQuarterFinalOverview,
  computeStandingsFromData,
  fetchMatchesWithJoin,
  normalizeMatch,
  normalizeSettings,
} from './normalizers';
import { getLeaderboard } from './leaderboardService';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const MOCK_STORE_KEY = 'shuttleos_mock_db_v1';

export async function getPublicScoreboard() {
  if (USE_MOCK) {
    let db = {
      teams: INITIAL_TEAMS,
      matches: INITIAL_MATCHES,
      settings: INITIAL_SETTINGS,
    };
    try {
      const raw = sessionStorage.getItem(MOCK_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.teams && parsed?.matches && parsed?.settings) {
          db = parsed;
        }
      }
    } catch {
      // Fallback
    }

    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    const enrichedMatches = db.matches
      .filter((m) => !m.stage || m.stage === 'group' || m.is_started)
      .map((m) => ({
        ...m,
        stage: m.stage || 'group',
        teamA: teamMap.get(String(m.teamAId)) || null,
        teamB: teamMap.get(String(m.teamBId)) || null,
        winner: m.winnerId ? teamMap.get(String(m.winnerId)) || null : null,
      }));
    const { leaderboard } = computeStandingsFromData(db.teams, db.matches);
    const liveMatches = enrichedMatches.filter((m) => m.status === 'Live');
    const upcomingMatches = enrichedMatches.filter((m) => m.status === 'Upcoming');
    const recentCompleted = [...enrichedMatches]
      .filter((m) => m.status === 'Completed')
      .sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated));

    return {
      tournamentName: db.settings.tournamentName,
      subtitle: db.settings.subtitle,
      venue: db.settings.venue,
      lastSyncedAt: new Date().toISOString(),
      liveCount: liveMatches.length,
      completedCount: recentCompleted.length,
      totalMatches: enrichedMatches.length,
      allMatches: enrichedMatches,
      courts: buildCourtSnapshots(enrichedMatches, db.settings.totalCourts),
      courtUpcoming: buildCourtUpcoming(enrichedMatches, db.settings.totalCourts),
      upcomingMatches: upcomingMatches.slice(0, 6),
      recentCompleted: recentCompleted.slice(0, 6),
      leaderboard,
      quarterFinals: buildQuarterFinalOverview(enrichedMatches, leaderboard),
    };
  }

  const [groupMatches, teamsRes, leaderboard, settingsRes, qfRes, sfRes, finalRes] =
    await Promise.all([
      fetchMatchesWithJoin(supabasePublic),
      supabasePublic.from('teams').select('*').order('team_number'),
      getLeaderboard(supabasePublic),
      supabasePublic.from('settings').select('*'),
      supabasePublic
        .from('quarter_final_matches')
        .select('*')
        .eq('is_started', true)
        .order('court')
        .order('id'),
      supabasePublic
        .from('semi_final_matches')
        .select('*')
        .eq('is_started', true)
        .order('court')
        .order('id'),
      supabasePublic
        .from('final_matches')
        .select('*')
        .eq('is_started', true)
        .order('id'),
    ]);

  const teamMap = new Map(
    (teamsRes.data || []).map((t) => [String(t.id ?? t.team_id), t])
  );

  const mapKnockout = (rows, stage, round) =>
    (rows || [])
      .map((row) =>
        normalizeMatch({
          ...row,
          match_code: row.id,
          round,
          stage,
          team_a: teamMap.get(String(row.team_a_id)) || null,
          team_b: teamMap.get(String(row.team_b_id)) || null,
          winner: row.winner_team_id
            ? teamMap.get(String(row.winner_team_id)) || null
            : null,
        })
      )
      .filter(Boolean);

  const qfMatches = qfRes.error ? [] : mapKnockout(qfRes.data, 'quarter_final', 6);
  const sfMatches = sfRes.error ? [] : mapKnockout(sfRes.data, 'semi_final', 7);
  const finalMatches = finalRes.error ? [] : mapKnockout(finalRes.data, 'final', 8);

  const matches = [...groupMatches, ...qfMatches, ...sfMatches, ...finalMatches];

  const settingsMap = {};
  (settingsRes.data || []).forEach((row) => {
    settingsMap[row.key] = row.value;
  });
  const settings = normalizeSettings(settingsMap);

  const liveMatches = matches.filter((m) => m.status === 'Live');
  const upcomingMatches = matches.filter((m) => m.status === 'Upcoming');
  const recentCompleted = [...matches]
    .filter((m) => m.status === 'Completed')
    .sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0));

  return {
    tournamentName: settings.tournamentName,
    subtitle: settings.subtitle,
    venue: settings.venue,
    lastSyncedAt: new Date().toISOString(),
    liveCount: liveMatches.length,
    completedCount: recentCompleted.length,
    totalMatches: matches.length,
    allMatches: matches,
    courts: buildCourtSnapshots(matches, settings.totalCourts),
    courtUpcoming: buildCourtUpcoming(matches, settings.totalCourts),
    upcomingMatches: upcomingMatches.slice(0, 6),
    recentCompleted: recentCompleted.slice(0, 6),
    leaderboard,
    quarterFinals: buildQuarterFinalOverview(matches, leaderboard),
  };
}

export function subscribeToScoreboard(onUpdate) {
  if (USE_MOCK) {
    return () => {};
  }

  const channel = supabasePublic
    .channel('public-tournament-scoreboard')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'matches' },
      () => onUpdate()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'quarter_final_matches' },
      () => onUpdate()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'semi_final_matches' },
      () => onUpdate()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'final_matches' },
      () => onUpdate()
    )
    .subscribe();

  return () => {
    void supabasePublic.removeChannel(channel);
  };
}
