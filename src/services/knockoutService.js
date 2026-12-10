import { supabase } from '../lib/supabaseClient';
import { getStoredSession } from './authService';
import { getLeaderboard } from './leaderboardService';
import {
  buildQuarterFinalOverview,
  fetchMatchesWithJoin,
  normalizeMatch,
} from './normalizers';
import { completeMatch, updateScore } from './tournamentService';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const MOCK_STORE_KEY = 'shuttleos_mock_db_v1';
const LOCAL_KNOCKOUT_KEY = 'shuttleos_local_knockouts_v1';

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function loadMockDb() {
  try {
    const raw = sessionStorage.getItem(MOCK_STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveMockDb(db) {
  try {
    sessionStorage.setItem(MOCK_STORE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage errors
  }
}

function loadLocalKnockouts() {
  try {
    const raw = localStorage.getItem(LOCAL_KNOCKOUT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalKnockouts(matches) {
  try {
    localStorage.setItem(LOCAL_KNOCKOUT_KEY, JSON.stringify(matches));
  } catch {
    // Ignore storage errors
  }
}

function toTeamRef(team) {
  if (!team) return null;
  return {
    id: team.teamId ?? team.id,
    name: team.teamName ?? team.name,
    player1: team.player1 ?? team.player_1 ?? '',
    player2: team.player2 ?? team.player_2 ?? '',
    group: team.group ?? null,
  };
}

function makeKnockoutMatch({
  id,
  round,
  courtId,
  stage,
  teamA,
  teamB,
}) {
  const refA = toTeamRef(teamA);
  const refB = toTeamRef(teamB);
  return {
    id,
    displayId: id,
    match_code: id,
    stage,
    round,
    courtId,
    teamAId: refA?.id ?? null,
    teamBId: refB?.id ?? null,
    scoreA: 0,
    scoreB: 0,
    winnerId: null,
    status: 'Upcoming',
    teamA: refA,
    teamB: refB,
    winner: null,
    lastUpdated: new Date().toISOString(),
  };
}

async function persistMatchesToSupabaseOrLocal(newMatches) {
  const matchCodes = newMatches.map((m) => m.id);
  const rows = newMatches.map((m) => ({
    match_code: m.id,
    round: m.round,
    court: m.courtId,
    team_a_id: m.teamAId,
    team_b_id: m.teamBId,
    score_a: 0,
    score_b: 0,
    winner_team_id: null,
    status: 'upcoming',
  }));

  // Clean up any unstarted rows for these match codes before inserting a reshuffled draw
  await supabase
    .from('matches')
    .delete()
    .in('match_code', matchCodes)
    .eq('status', 'upcoming');

  const { error } = await supabase.from('matches').insert(rows);
  if (!error) {
    return { source: 'supabase' };
  }

  // Fallback: persist locally so referees can immediately run the draw even if DB RLS restricts INSERT
  const existing = loadLocalKnockouts().filter(
    (item) => !newMatches.some((n) => n.id === item.id)
  );
  saveLocalKnockouts([...existing, ...newMatches]);
  return { source: 'local', warning: error.message };
}

export async function getKnockoutState() {
  if (USE_MOCK) {
    const db = loadMockDb();
    const matches = (db?.matches || []).map((m) => {
      const teamA = db.teams.find((t) => String(t.id) === String(m.teamAId)) || null;
      const teamB = db.teams.find((t) => String(t.id) === String(m.teamBId)) || null;
      const winner = m.winnerId
        ? db.teams.find((t) => String(t.id) === String(m.winnerId)) || null
        : null;
      return normalizeMatch({
        ...m,
        teamA,
        teamB,
        winner,
      });
    });

    const leaderboard = await getLeaderboard();
    const overview = buildQuarterFinalOverview(matches, leaderboard);

    const qfMatches = matches.filter((m) => m.stage === 'quarter_final');
    const sfMatches = matches.filter((m) => m.stage === 'semi_final');
    const finalMatches = matches.filter((m) => m.stage === 'final');

    return buildStageSummary(overview, qfMatches, sfMatches, finalMatches, 'mock');
  }

  const [dbMatches, leaderboard] = await Promise.all([
    fetchMatchesWithJoin(supabase),
    getLeaderboard(),
  ]);

  const localMatches = loadLocalKnockouts().map(normalizeMatch).filter(Boolean);
  const dbIds = new Set(dbMatches.map((m) => m.displayId || m.id));
  const mergedKnockouts = [
    ...dbMatches.filter((m) => m.stage !== 'group'),
    ...localMatches.filter((m) => !dbIds.has(m.displayId || m.id)),
  ];

  const groupMatches = dbMatches.filter((m) => m.stage === 'group');
  const overview = buildQuarterFinalOverview(groupMatches, leaderboard);

  const qfMatches = mergedKnockouts.filter((m) => m.stage === 'quarter_final');
  const sfMatches = mergedKnockouts.filter((m) => m.stage === 'semi_final');
  const finalMatches = mergedKnockouts.filter((m) => m.stage === 'final');

  return buildStageSummary(
    overview,
    qfMatches,
    sfMatches,
    finalMatches,
    localMatches.length > 0 ? 'local' : 'supabase'
  );
}

function buildStageSummary(overview, qfMatches, sfMatches, finalMatches, storageMode) {
  const qualifiers = overview.groups.flatMap((g) => g.qualifiers);

  const qfCourt1 = qfMatches.filter((m) => Number(m.courtId) === 1);
  const qfCourt2 = qfMatches.filter((m) => Number(m.courtId) === 2);

  const qfComplete =
    qfMatches.length === 4 && qfMatches.every((m) => m.status === 'Completed');

  const sfQualifiersFromCourt1 = qfCourt1
    .filter((m) => m.status === 'Completed' && m.winner)
    .map((m) => ({
      ...m.winner,
      fromCourt: 1,
      fromMatch: m.displayId || m.id,
    }));

  const sfQualifiersFromCourt2 = qfCourt2
    .filter((m) => m.status === 'Completed' && m.winner)
    .map((m) => ({
      ...m.winner,
      fromCourt: 2,
      fromMatch: m.displayId || m.id,
    }));

  const sfQualifiers = [...sfQualifiersFromCourt1, ...sfQualifiersFromCourt2];

  const sfComplete =
    sfMatches.length === 2 && sfMatches.every((m) => m.status === 'Completed');

  const finalQualifiers = sfMatches
    .filter((m) => m.status === 'Completed' && m.winner)
    .map((m) => ({
      ...m.winner,
      fromCourt: m.courtId,
      fromMatch: m.displayId || m.id,
    }));

  const finalMatch = finalMatches[0] || null;
  const champion =
    finalMatch?.status === 'Completed' ? finalMatch.winner : null;

  return {
    storageMode,
    overview,
    qualifiers,
    qfMatches,
    qfCourt1,
    qfCourt2,
    qfComplete,
    sfQualifiersFromCourt1,
    sfQualifiersFromCourt2,
    sfQualifiers,
    sfMatches,
    sfComplete,
    finalQualifiers,
    finalMatch,
    champion,
  };
}

export async function generateQuarterFinals() {
  const state = await getKnockoutState();

  if (!state.overview.groupStageComplete) {
    throw new Error(
      'Complete all Group Stage matches before generating the Quarter-Final draw.'
    );
  }

  if (state.qualifiers.length < 8) {
    throw new Error(
      `Expected 8 qualified teams (top 2 from Groups A–D), found ${state.qualifiers.length}.`
    );
  }

  if (state.qfMatches.some((m) => m.status !== 'Upcoming')) {
    throw new Error(
      'Cannot regenerate Quarter-Finals once a Quarter-Final match has started.'
    );
  }

  // Randomly shuffle all 8 qualified teams: 4 teams (2 matches) on Court 1, 4 teams (2 matches) on Court 2
  const shuffled = shuffleArray(state.qualifiers);

  const newQfMatches = [
    makeKnockoutMatch({
      id: 'QF1',
      round: 6,
      courtId: 1,
      stage: 'quarter_final',
      teamA: shuffled[0],
      teamB: shuffled[1],
    }),
    makeKnockoutMatch({
      id: 'QF2',
      round: 6,
      courtId: 1,
      stage: 'quarter_final',
      teamA: shuffled[2],
      teamB: shuffled[3],
    }),
    makeKnockoutMatch({
      id: 'QF3',
      round: 6,
      courtId: 2,
      stage: 'quarter_final',
      teamA: shuffled[4],
      teamB: shuffled[5],
    }),
    makeKnockoutMatch({
      id: 'QF4',
      round: 6,
      courtId: 2,
      stage: 'quarter_final',
      teamA: shuffled[6],
      teamB: shuffled[7],
    }),
  ];

  if (USE_MOCK) {
    const db = loadMockDb();
    db.matches = [
      ...db.matches.filter(
        (m) => m.stage !== 'quarter_final' && !['QF1', 'QF2', 'QF3', 'QF4'].includes(m.id)
      ),
      ...newQfMatches,
    ];
    saveMockDb(db);
    return getKnockoutState();
  }

  await persistMatchesToSupabaseOrLocal(newQfMatches);
  return getKnockoutState();
}

export async function generateSemiFinals() {
  const state = await getKnockoutState();

  if (!state.qfComplete) {
    throw new Error(
      'All 4 Quarter-Final matches (2 on Court 1 and 2 on Court 2) must be completed first.'
    );
  }

  if (state.sfMatches.some((m) => m.status !== 'Upcoming')) {
    throw new Error(
      'Cannot regenerate Semi-Finals once a Semi-Final match has started.'
    );
  }

  // Randomly pair the 4 Quarter-Final winners (2 from Court 1 + 2 from Court 2)
  const shuffled = shuffleArray(state.sfQualifiers);

  const newSfMatches = [
    makeKnockoutMatch({
      id: 'SF1',
      round: 7,
      courtId: 1,
      stage: 'semi_final',
      teamA: shuffled[0],
      teamB: shuffled[1],
    }),
    makeKnockoutMatch({
      id: 'SF2',
      round: 7,
      courtId: 2,
      stage: 'semi_final',
      teamA: shuffled[2],
      teamB: shuffled[3],
    }),
  ];

  if (USE_MOCK) {
    const db = loadMockDb();
    db.matches = [
      ...db.matches.filter(
        (m) => m.stage !== 'semi_final' && !['SF1', 'SF2'].includes(m.id)
      ),
      ...newSfMatches,
    ];
    saveMockDb(db);
    return getKnockoutState();
  }

  await persistMatchesToSupabaseOrLocal(newSfMatches);
  return getKnockoutState();
}

export async function generateFinal() {
  const state = await getKnockoutState();

  if (!state.sfComplete) {
    throw new Error('Both Semi-Final matches must be completed first.');
  }

  if (state.finalMatch && state.finalMatch.status !== 'Upcoming') {
    throw new Error('The Final match has already started or completed.');
  }

  const newFinal = makeKnockoutMatch({
    id: 'FINAL',
    round: 8,
    courtId: 1,
    stage: 'final',
    teamA: state.finalQualifiers[0],
    teamB: state.finalQualifiers[1],
  });

  if (USE_MOCK) {
    const db = loadMockDb();
    db.matches = [
      ...db.matches.filter((m) => m.stage !== 'final' && m.id !== 'FINAL'),
      newFinal,
    ];
    saveMockDb(db);
    return getKnockoutState();
  }

  await persistMatchesToSupabaseOrLocal([newFinal]);
  return getKnockoutState();
}

export async function saveKnockoutMatchScore(match, { scoreA, scoreB }) {
  const localItems = loadLocalKnockouts();
  const localIndex = localItems.findIndex((m) => m.id === match.id);

  if (!USE_MOCK && localIndex !== -1) {
    const session = getStoredSession();
    if (
      session?.user?.role === 'referee' &&
      Number(session.user.courtId) !== Number(match.courtId)
    ) {
      throw new Error('Referees can only update scores for their assigned court.');
    }
    localItems[localIndex] = {
      ...localItems[localIndex],
      scoreA: Number(scoreA),
      scoreB: Number(scoreB),
      status: 'Live',
      lastUpdated: new Date().toISOString(),
    };
    saveLocalKnockouts(localItems);
    return getKnockoutState();
  }

  await updateScore(match.id, { scoreA, scoreB });
  return getKnockoutState();
}

export async function completeKnockoutMatch(match, { scoreA, scoreB }) {
  const parsedA = Number(scoreA);
  const parsedB = Number(scoreB);
  if (parsedA === parsedB) {
    throw new Error('A knockout match cannot end in a tie.');
  }

  const localItems = loadLocalKnockouts();
  const localIndex = localItems.findIndex((m) => m.id === match.id);

  if (!USE_MOCK && localIndex !== -1) {
    const session = getStoredSession();
    if (
      session?.user?.role === 'referee' &&
      Number(session.user.courtId) !== Number(match.courtId)
    ) {
      throw new Error('Referees can only complete matches on their assigned court.');
    }
    const current = localItems[localIndex];
    const winnerTeam = parsedA > parsedB ? current.teamA : current.teamB;
    localItems[localIndex] = {
      ...current,
      scoreA: parsedA,
      scoreB: parsedB,
      winnerId: winnerTeam?.id ?? null,
      winner: winnerTeam ?? null,
      status: 'Completed',
      lastUpdated: new Date().toISOString(),
    };
    saveLocalKnockouts(localItems);
    return getKnockoutState();
  }

  await completeMatch(match.id, { scoreA: parsedA, scoreB: parsedB });
  return getKnockoutState();
}
