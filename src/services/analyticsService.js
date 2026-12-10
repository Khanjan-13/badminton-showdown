import { supabase } from '../lib/supabaseClient';
import { INITIAL_MATCHES, INITIAL_TEAMS } from '../data/mockData';
import { getStoredSession } from './authService';
import { canManageKnockoutDraws } from './knockoutHelpers';
import { getKnockoutState } from './knockoutService';
import { fetchMatchesWithJoin } from './normalizers';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const MOCK_STORE_KEY = 'shuttleos_mock_db_v1';

function assertKhanjanOrAdmin() {
  const session = getStoredSession();
  if (!canManageKnockoutDraws(session?.user)) {
    throw new Error(
      'Only Referee 1 (Khanjan) or Tournament Admin can access this action.'
    );
  }
  return session.user;
}

function stageLabel(stage) {
  if (stage === 'quarter_final') return 'Quarter-Final';
  if (stage === 'semi_final') return 'Semi-Final';
  if (stage === 'final') return 'Final';
  return 'Group Stage';
}

export async function getMatchAnalytics() {
  assertKhanjanOrAdmin();

  const [groupMatches, knockoutState] = await Promise.all([
    USE_MOCK
      ? (async () => {
          const raw = sessionStorage.getItem(MOCK_STORE_KEY);
          const db = raw ? JSON.parse(raw) : { teams: INITIAL_TEAMS, matches: INITIAL_MATCHES };
          const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
          return db.matches
            .filter((m) => !m.stage || m.stage === 'group')
            .map((m) => ({
              ...m,
              displayId: m.match_code || m.id,
              stage: 'group',
              teamA: teamMap.get(String(m.teamAId)) || null,
              teamB: teamMap.get(String(m.teamBId)) || null,
              winner: m.winnerId ? teamMap.get(String(m.winnerId)) || null : null,
            }));
        })()
      : fetchMatchesWithJoin(supabase),
    getKnockoutState(),
  ]);

  const allMatches = [
    ...groupMatches.filter((m) => m.stage === 'group'),
    ...(knockoutState.qfMatches || []),
    ...(knockoutState.sfMatches || []),
    ...(knockoutState.finalMatch ? [knockoutState.finalMatch] : []),
  ].map((m) => {
    const scoreA = Number(m.scoreA) || 0;
    const scoreB = Number(m.scoreB) || 0;
    const totalPoints = scoreA + scoreB;
    const margin = Math.abs(scoreA - scoreB);
    return {
      ...m,
      stageLabel: stageLabel(m.stage),
      scoreA,
      scoreB,
      totalPoints,
      margin,
    };
  });

  const completed = allMatches.filter((m) => m.status === 'Completed');
  const live = allMatches.filter((m) => m.status === 'Live');
  const upcoming = allMatches.filter((m) => m.status === 'Upcoming');

  const totalPointsScored = allMatches.reduce((sum, m) => sum + m.totalPoints, 0);
  const avgPointsPerCompleted = completed.length
    ? Math.round(
        (completed.reduce((sum, m) => sum + m.totalPoints, 0) / completed.length) *
          10
      ) / 10
    : 0;
  const avgMargin = completed.length
    ? Math.round(
        (completed.reduce((sum, m) => sum + m.margin, 0) / completed.length) * 10
      ) / 10
    : 0;

  const closestMatch =
    [...completed].sort((a, b) => a.margin - b.margin || b.totalPoints - a.totalPoints)[0] ||
    null;
  const highestScoringMatch =
    [...completed].sort((a, b) => b.totalPoints - a.totalPoints)[0] || null;

  const courtBreakdown = [1, 2, 3].map((courtId) => {
    const courtMatches = allMatches.filter((m) => Number(m.courtId) === courtId);
    const courtCompleted = courtMatches.filter((m) => m.status === 'Completed');
    const courtLive = courtMatches.filter((m) => m.status === 'Live');
    const courtPoints = courtMatches.reduce((sum, m) => sum + m.totalPoints, 0);
    return {
      courtId,
      courtName: `Court ${courtId}`,
      total: courtMatches.length,
      completed: courtCompleted.length,
      live: courtLive.length,
      upcoming: courtMatches.length - courtCompleted.length - courtLive.length,
      totalPoints: courtPoints,
      avgPoints: courtCompleted.length
        ? Math.round(
            (courtCompleted.reduce((s, m) => s + m.totalPoints, 0) /
              courtCompleted.length) *
              10
          ) / 10
        : 0,
    };
  });

  return {
    summary: {
      totalMatches: allMatches.length,
      completedMatches: completed.length,
      liveMatches: live.length,
      upcomingMatches: upcoming.length,
      completionPct: allMatches.length
        ? Math.round((completed.length / allMatches.length) * 100)
        : 0,
      totalPointsScored,
      avgPointsPerCompleted,
      avgMargin,
      closestMatch,
      highestScoringMatch,
    },
    courtBreakdown,
    groups: knockoutState.overview?.groups || [],
    matches: allMatches,
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadMatchesCsv(matches = []) {
  const headers = [
    'Stage',
    'Match ID',
    'Round',
    'Court',
    'Team A',
    'Team A Players',
    'Team B',
    'Team B Players',
    'Score A',
    'Score B',
    'Point Margin',
    'Total Points',
    'Winner',
    'Status',
    'Last Updated',
  ];

  const rows = matches.map((m) => {
    const teamAPlayers = [m.teamA?.player1 ?? m.teamA?.player_1, m.teamA?.player2 ?? m.teamA?.player_2]
      .filter(Boolean)
      .join(' & ');
    const teamBPlayers = [m.teamB?.player1 ?? m.teamB?.player_1, m.teamB?.player2 ?? m.teamB?.player_2]
      .filter(Boolean)
      .join(' & ');

    const scoreA = Number(m.scoreA) || 0;
    const scoreB = Number(m.scoreB) || 0;

    return [
      m.stageLabel || stageLabel(m.stage),
      m.displayId || m.id,
      m.round,
      `Court ${m.courtId}`,
      m.teamA?.name || 'TBD',
      teamAPlayers || '—',
      m.teamB?.name || 'TBD',
      teamBPlayers || '—',
      scoreA,
      scoreB,
      Math.abs(scoreA - scoreB),
      scoreA + scoreB,
      m.winner?.name || '—',
      m.status,
      m.lastUpdated || '',
    ].map(escapeCsvCell);
  });

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join(
      '\r\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `badminton-showdown-matches-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function resetAllTournamentData() {
  assertKhanjanOrAdmin();

  if (USE_MOCK) {
    const raw = sessionStorage.getItem(MOCK_STORE_KEY);
    const db = raw ? JSON.parse(raw) : { teams: INITIAL_TEAMS };
    const freshMatches = INITIAL_MATCHES.map((m) => ({
      ...m,
      scoreA: 0,
      scoreB: 0,
      winnerId: null,
      status: 'Upcoming',
      lastUpdated: new Date().toISOString(),
    }));
    sessionStorage.setItem(
      MOCK_STORE_KEY,
      JSON.stringify({
        ...db,
        matches: freshMatches,
        knockoutFlags: {
          qfStarted: false,
          sfStarted: false,
          finalStarted: false,
        },
      })
    );
    return;
  }

  // 1. Fetch all group matches and reset every one to 0-0 Upcoming
  const { data: existingMatches, error: fetchError } = await supabase
    .from('matches')
    .select('id');

  if (fetchError) throw fetchError;

  const matchIds = (existingMatches || []).map((m) => m.id);
  if (matchIds.length > 0) {
    const { error: resetError } = await supabase
      .from('matches')
      .update({
        score_a: 0,
        score_b: 0,
        winner_team_id: null,
        status: 'upcoming',
        updated_at: new Date().toISOString(),
      })
      .in('id', matchIds);

    if (resetError) throw resetError;
  }

  // 2. Clear all knockout stage tables (ignore missing table errors if not yet created)
  const knockoutTables = [
    'quarter_final_matches',
    'semi_final_matches',
    'final_matches',
  ];

  for (const table of knockoutTables) {
    const { error } = await supabase.from(table).delete().neq('id', '');
    if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
      throw error;
    }
  }
}
