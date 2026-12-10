import { supabase } from '../lib/supabaseClient';
import { supabasePublic } from '../lib/supabasePublicClient';
import { getStoredSession } from './authService';
import { canManageKnockoutDraws } from './knockoutHelpers';
import { getLeaderboard } from './leaderboardService';
import {
  buildQuarterFinalOverview,
  fetchMatchesWithJoin,
  normalizeMatch,
} from './normalizers';
import { completeMatch, updateScore } from './tournamentService';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const MOCK_STORE_KEY = 'shuttleos_mock_db_v1';

const TABLE_BY_STAGE = {
  quarter_final: 'quarter_final_matches',
  semi_final: 'semi_final_matches',
  final: 'final_matches',
};

export { canManageKnockoutDraws };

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

function enrichKnockoutRows(rows, teamMap, stage, defaultRound) {
  return (rows || [])
    .map((row) => {
      const teamA = teamMap.get(String(row.team_a_id)) || null;
      const teamB = teamMap.get(String(row.team_b_id)) || null;
      const winner = row.winner_team_id
        ? teamMap.get(String(row.winner_team_id)) || null
        : null;

      return normalizeMatch({
        ...row,
        match_code: row.id,
        round: defaultRound,
        stage,
        team_a: teamA,
        team_b: teamB,
        winner,
      });
    })
    .filter(Boolean);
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

function makeMockKnockoutMatch({ id, round, courtId, stage, teamA, teamB }) {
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
    is_started: false,
    teamA: refA,
    teamB: refB,
    winner: null,
    lastUpdated: new Date().toISOString(),
  };
}

function buildStageSummary(overview, qfRows, sfRows, finalRows, flags = {}) {
  const qualifiers = overview.groups.flatMap((g) => g.qualifiers);

  const qfStarted =
    flags.qfStarted !== undefined
      ? Boolean(flags.qfStarted)
      : qfRows.length === 4 && qfRows.every((m) => Boolean(m.is_started));
  const sfStarted =
    flags.sfStarted !== undefined
      ? Boolean(flags.sfStarted)
      : sfRows.length === 2 && sfRows.every((m) => Boolean(m.is_started));
  const finalStarted =
    flags.finalStarted !== undefined
      ? Boolean(flags.finalStarted)
      : finalRows.length === 1 && finalRows.every((m) => Boolean(m.is_started));

  const qfCourt1 = qfRows.filter((m) => Number(m.courtId) === 1);
  const qfCourt2 = qfRows.filter((m) => Number(m.courtId) === 2);

  const qfComplete =
    qfStarted &&
    qfRows.length === 4 &&
    qfRows.every((m) => m.status === 'Completed');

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
    sfStarted &&
    sfRows.length === 2 &&
    sfRows.every((m) => m.status === 'Completed');

  const finalQualifiers = sfRows
    .filter((m) => m.status === 'Completed' && m.winner)
    .map((m) => ({
      ...m.winner,
      fromCourt: m.courtId,
      fromMatch: m.displayId || m.id,
    }));

  const finalMatch = finalRows[0] || null;
  const champion =
    finalStarted && finalMatch?.status === 'Completed'
      ? finalMatch.winner
      : null;

  return {
    tablesMissing: Boolean(flags.tablesMissing),
    overview,
    qualifiers,
    qfStarted,
    sfStarted,
    finalStarted,
    qfMatches: qfRows,
    qfCourt1,
    qfCourt2,
    qfComplete,
    sfQualifiersFromCourt1,
    sfQualifiersFromCourt2,
    sfQualifiers,
    sfMatches: sfRows,
    sfComplete,
    finalQualifiers,
    finalMatch,
    champion,
  };
}

export async function getKnockoutState() {
  if (USE_MOCK) {
    const db = loadMockDb();
    const matches = (db?.matches || []).map((m) => {
      const teamA =
        db.teams.find((t) => String(t.id) === String(m.teamAId)) || null;
      const teamB =
        db.teams.find((t) => String(t.id) === String(m.teamBId)) || null;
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

    const qfRows = matches.filter((m) => m.stage === 'quarter_final');
    const sfRows = matches.filter((m) => m.stage === 'semi_final');
    const finalRows = matches.filter((m) => m.stage === 'final');
    const mockFlags = db?.knockoutFlags || {
      qfStarted: false,
      sfStarted: false,
      finalStarted: false,
    };

    return buildStageSummary(overview, qfRows, sfRows, finalRows, mockFlags);
  }

  const session = getStoredSession();
  const readClient = session?.token ? supabase : supabasePublic;

  const [dbMatches, teamsRes, leaderboard, qfRes, sfRes, finalRes] =
    await Promise.all([
      fetchMatchesWithJoin(supabasePublic),
      supabasePublic.from('teams').select('*').order('team_number'),
      getLeaderboard(supabasePublic),
      readClient
        .from('quarter_final_matches')
        .select('*')
        .order('court')
        .order('id'),
      readClient
        .from('semi_final_matches')
        .select('*')
        .order('court')
        .order('id'),
      readClient.from('final_matches').select('*').order('id'),
    ]);

  if (teamsRes.error) throw teamsRes.error;

  const tablesMissing = [qfRes.error, sfRes.error, finalRes.error].some(
    (err) => err && (err.code === 'PGRST205' || err.code === '42P01')
  );

  const firstFatalError = [qfRes.error, sfRes.error, finalRes.error].find(
    (err) => err && err.code !== 'PGRST205' && err.code !== '42P01'
  );
  if (firstFatalError) {
    throw firstFatalError;
  }

  const teamMap = new Map(
    (teamsRes.data || []).map((t) => [String(t.id ?? t.team_id), t])
  );

  const groupMatches = dbMatches.filter((m) => m.stage === 'group');
  const overview = buildQuarterFinalOverview(groupMatches, leaderboard);

  const qfRows = enrichKnockoutRows(qfRes.data, teamMap, 'quarter_final', 6);
  const sfRows = enrichKnockoutRows(sfRes.data, teamMap, 'semi_final', 7);
  const finalRows = enrichKnockoutRows(finalRes.data, teamMap, 'final', 8);

  return buildStageSummary(overview, qfRows, sfRows, finalRows, {
    tablesMissing,
  });
}

function assertCanManageDraws() {
  const session = getStoredSession();
  if (!canManageKnockoutDraws(session?.user)) {
    throw new Error(
      'Only Referee 1 (Khanjan) or Tournament Admin can perform this action.'
    );
  }
  return session.user;
}

export async function shuffleQuarterFinals() {
  const user = assertCanManageDraws();
  const state = await getKnockoutState();

  if (state.tablesMissing) {
    throw new Error(
      'Knockout tables are not created in Supabase yet. Run frontend/supabase/knockouts.sql in Supabase SQL Editor.'
    );
  }
  if (!state.overview.groupStageComplete) {
    throw new Error(
      'Complete all Group Stage matches before shuffling Quarter-Finals.'
    );
  }
  if (state.qualifiers.length < 8) {
    throw new Error(
      `Expected 8 qualified teams (top 2 from Groups A–D), found ${state.qualifiers.length}.`
    );
  }
  if (state.qfMatches.some((m) => m.status !== 'Upcoming')) {
    throw new Error(
      'Cannot reshuffle Quarter-Finals once a Quarter-Final match has started scoring.'
    );
  }

  const shuffled = shuffleArray(state.qualifiers);

  if (USE_MOCK) {
    const newQfMatches = [
      makeMockKnockoutMatch({
        id: 'QF1',
        round: 6,
        courtId: 1,
        stage: 'quarter_final',
        teamA: shuffled[0],
        teamB: shuffled[1],
      }),
      makeMockKnockoutMatch({
        id: 'QF2',
        round: 6,
        courtId: 1,
        stage: 'quarter_final',
        teamA: shuffled[2],
        teamB: shuffled[3],
      }),
      makeMockKnockoutMatch({
        id: 'QF3',
        round: 6,
        courtId: 2,
        stage: 'quarter_final',
        teamA: shuffled[4],
        teamB: shuffled[5],
      }),
      makeMockKnockoutMatch({
        id: 'QF4',
        round: 6,
        courtId: 2,
        stage: 'quarter_final',
        teamA: shuffled[6],
        teamB: shuffled[7],
      }),
    ];

    const db = loadMockDb();
    db.knockoutFlags = {
      ...(db.knockoutFlags || {}),
      qfStarted: false,
    };
    db.matches = [
      ...(db.matches || []).filter(
        (m) => m.stage !== 'quarter_final' && !['QF1', 'QF2', 'QF3', 'QF4'].includes(m.id)
      ),
      ...newQfMatches,
    ];
    saveMockDb(db);
    return getKnockoutState();
  }

  const nowIso = new Date().toISOString();
  const rows = [
    { id: 'QF1', court: 1, team_a_id: shuffled[0].teamId, team_b_id: shuffled[1].teamId },
    { id: 'QF2', court: 1, team_a_id: shuffled[2].teamId, team_b_id: shuffled[3].teamId },
    { id: 'QF3', court: 2, team_a_id: shuffled[4].teamId, team_b_id: shuffled[5].teamId },
    { id: 'QF4', court: 2, team_a_id: shuffled[6].teamId, team_b_id: shuffled[7].teamId },
  ].map((r) => ({
    ...r,
    score_a: 0,
    score_b: 0,
    winner_team_id: null,
    status: 'upcoming',
    is_started: false,
    updated_by: user.id || null,
    updated_at: nowIso,
  }));

  const { error } = await supabase
    .from('quarter_final_matches')
    .upsert(rows, { onConflict: 'id' });

  if (error) throw error;
  return getKnockoutState();
}

export async function startQuarterFinals() {
  const user = assertCanManageDraws();
  const state = await getKnockoutState();

  if (state.qfMatches.length !== 4) {
    throw new Error('Shuffle the Quarter-Final matches first before starting.');
  }

  if (USE_MOCK) {
    const db = loadMockDb();
    db.knockoutFlags = { ...(db.knockoutFlags || {}), qfStarted: true };
    db.matches = db.matches.map((m) =>
      m.stage === 'quarter_final' ? { ...m, is_started: true } : m
    );
    saveMockDb(db);
    return getKnockoutState();
  }

  const { error } = await supabase
    .from('quarter_final_matches')
    .update({
      is_started: true,
      updated_by: user.id || null,
      updated_at: new Date().toISOString(),
    })
    .in('id', ['QF1', 'QF2', 'QF3', 'QF4']);

  if (error) throw error;
  return getKnockoutState();
}

export async function shuffleSemiFinals() {
  const user = assertCanManageDraws();
  const state = await getKnockoutState();

  if (!state.qfComplete) {
    throw new Error(
      'All 4 Quarter-Final matches (2 on Court 1 and 2 on Court 2) must be completed first.'
    );
  }
  if (state.sfMatches.some((m) => m.status !== 'Upcoming')) {
    throw new Error(
      'Cannot reshuffle Semi-Finals once a Semi-Final match has started scoring.'
    );
  }

  const shuffled = shuffleArray(state.sfQualifiers);

  if (USE_MOCK) {
    const newSfMatches = [
      makeMockKnockoutMatch({
        id: 'SF1',
        round: 7,
        courtId: 1,
        stage: 'semi_final',
        teamA: shuffled[0],
        teamB: shuffled[1],
      }),
      makeMockKnockoutMatch({
        id: 'SF2',
        round: 7,
        courtId: 2,
        stage: 'semi_final',
        teamA: shuffled[2],
        teamB: shuffled[3],
      }),
    ];

    const db = loadMockDb();
    db.knockoutFlags = {
      ...(db.knockoutFlags || {}),
      sfStarted: false,
    };
    db.matches = [
      ...(db.matches || []).filter(
        (m) => m.stage !== 'semi_final' && !['SF1', 'SF2'].includes(m.id)
      ),
      ...newSfMatches,
    ];
    saveMockDb(db);
    return getKnockoutState();
  }

  const nowIso = new Date().toISOString();
  const rows = [
    { id: 'SF1', court: 1, team_a_id: shuffled[0].id, team_b_id: shuffled[1].id },
    { id: 'SF2', court: 2, team_a_id: shuffled[2].id, team_b_id: shuffled[3].id },
  ].map((r) => ({
    ...r,
    score_a: 0,
    score_b: 0,
    winner_team_id: null,
    status: 'upcoming',
    is_started: false,
    updated_by: user.id || null,
    updated_at: nowIso,
  }));

  const { error } = await supabase
    .from('semi_final_matches')
    .upsert(rows, { onConflict: 'id' });

  if (error) throw error;
  return getKnockoutState();
}

export async function startSemiFinals() {
  const user = assertCanManageDraws();
  const state = await getKnockoutState();

  if (state.sfMatches.length !== 2) {
    throw new Error('Shuffle the Semi-Final matches first before starting.');
  }

  if (USE_MOCK) {
    const db = loadMockDb();
    db.knockoutFlags = { ...(db.knockoutFlags || {}), sfStarted: true };
    db.matches = db.matches.map((m) =>
      m.stage === 'semi_final' ? { ...m, is_started: true } : m
    );
    saveMockDb(db);
    return getKnockoutState();
  }

  const { error } = await supabase
    .from('semi_final_matches')
    .update({
      is_started: true,
      updated_by: user.id || null,
      updated_at: new Date().toISOString(),
    })
    .in('id', ['SF1', 'SF2']);

  if (error) throw error;
  return getKnockoutState();
}

export async function startFinal() {
  const user = assertCanManageDraws();
  const state = await getKnockoutState();

  if (!state.sfComplete || state.finalQualifiers.length < 2) {
    throw new Error('Both Semi-Final matches must be completed first.');
  }

  if (USE_MOCK) {
    const newFinal = makeMockKnockoutMatch({
      id: 'FINAL',
      round: 8,
      courtId: 1,
      stage: 'final',
      teamA: state.finalQualifiers[0],
      teamB: state.finalQualifiers[1],
    });
    newFinal.is_started = true;

    const db = loadMockDb();
    db.knockoutFlags = { ...(db.knockoutFlags || {}), finalStarted: true };
    db.matches = [
      ...(db.matches || []).filter((m) => m.stage !== 'final' && m.id !== 'FINAL'),
      newFinal,
    ];
    saveMockDb(db);
    return getKnockoutState();
  }

  const { error } = await supabase.from('final_matches').upsert(
    {
      id: 'FINAL',
      court: 1,
      team_a_id: state.finalQualifiers[0].id,
      team_b_id: state.finalQualifiers[1].id,
      score_a: 0,
      score_b: 0,
      winner_team_id: null,
      status: 'upcoming',
      is_started: true,
      updated_by: user.id || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) throw error;
  return getKnockoutState();
}

export async function saveKnockoutMatchScore(match, { scoreA, scoreB }) {
  const parsedA = Number(scoreA);
  const parsedB = Number(scoreB);

  if (
    !Number.isInteger(parsedA) ||
    !Number.isInteger(parsedB) ||
    parsedA < 0 ||
    parsedB < 0
  ) {
    throw new Error('Scores must be non-negative whole integers.');
  }

  const session = getStoredSession();
  if (
    session?.user?.role === 'referee' &&
    Number(session.user.courtId) !== Number(match.courtId)
  ) {
    throw new Error('Referees can only score matches assigned to their court.');
  }

  if (USE_MOCK) {
    await updateScore(match.id, { scoreA: parsedA, scoreB: parsedB });
    return getKnockoutState();
  }

  const table = TABLE_BY_STAGE[match.stage];
  if (!table) {
    throw new Error(`Unsupported knockout stage: ${match.stage}`);
  }

  const isAlreadyCompleted = match.status === 'Completed';
  if (isAlreadyCompleted && parsedA === parsedB) {
    throw new Error('A completed match cannot end in a tie.');
  }

  const nextWinnerId = isAlreadyCompleted
    ? parsedA > parsedB
      ? match.teamAId
      : match.teamBId
    : null;

  const { error } = await supabase
    .from(table)
    .update({
      score_a: parsedA,
      score_b: parsedB,
      status: isAlreadyCompleted ? 'completed' : 'live',
      winner_team_id: nextWinnerId,
      updated_by: session?.user?.id || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', match.id);

  if (error) throw error;
  return getKnockoutState();
}

export async function completeKnockoutMatch(match, { scoreA, scoreB }) {
  const parsedA = Number(scoreA);
  const parsedB = Number(scoreB);
  if (
    !Number.isInteger(parsedA) ||
    !Number.isInteger(parsedB) ||
    parsedA < 0 ||
    parsedB < 0
  ) {
    throw new Error('Final scores must be non-negative whole integers.');
  }
  if (parsedA === parsedB) {
    throw new Error('A knockout match cannot end in a tie.');
  }

  const session = getStoredSession();
  if (
    session?.user?.role === 'referee' &&
    Number(session.user.courtId) !== Number(match.courtId)
  ) {
    throw new Error('Referees can only complete matches assigned to their court.');
  }

  if (USE_MOCK) {
    await completeMatch(match.id, { scoreA: parsedA, scoreB: parsedB });
    return getKnockoutState();
  }

  const table = TABLE_BY_STAGE[match.stage];
  if (!table) {
    throw new Error(`Unsupported knockout stage: ${match.stage}`);
  }

  const winnerId = parsedA > parsedB ? match.teamAId : match.teamBId;

  const { error } = await supabase
    .from(table)
    .update({
      score_a: parsedA,
      score_b: parsedB,
      winner_team_id: winnerId,
      status: 'completed',
      updated_by: session?.user?.id || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', match.id);

  if (error) throw error;
  return getKnockoutState();
}

export async function resetKnockoutMatch(match) {
  const user = assertCanManageDraws();

  if (USE_MOCK) {
    const db = loadMockDb();
    db.matches = (db.matches || []).map((m) =>
      String(m.id) === String(match.id)
        ? {
            ...m,
            scoreA: 0,
            scoreB: 0,
            winnerId: null,
            status: 'Upcoming',
            lastUpdated: new Date().toISOString(),
          }
        : m
    );
    saveMockDb(db);
    return getKnockoutState();
  }

  const table = TABLE_BY_STAGE[match.stage];
  if (!table) {
    throw new Error(`Unsupported knockout stage: ${match.stage}`);
  }

  const { error } = await supabase
    .from(table)
    .update({
      score_a: 0,
      score_b: 0,
      winner_team_id: null,
      status: 'upcoming',
      updated_by: user.id || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', match.id);

  if (error) throw error;
  return getKnockoutState();
}

export async function resetKnockoutStage(stage) {
  assertCanManageDraws();

  if (USE_MOCK) {
    const db = loadMockDb();
    db.matches = (db.matches || []).filter((m) => m.stage !== stage);
    db.knockoutFlags = {
      ...(db.knockoutFlags || {}),
      ...(stage === 'quarter_final' ? { qfStarted: false } : {}),
      ...(stage === 'semi_final' ? { sfStarted: false } : {}),
      ...(stage === 'final' ? { finalStarted: false } : {}),
    };
    saveMockDb(db);
    return getKnockoutState();
  }

  const table = TABLE_BY_STAGE[stage];
  if (!table) {
    throw new Error(`Unsupported knockout stage: ${stage}`);
  }

  const { error } = await supabase.from(table).delete().neq('id', '');
  if (error) throw error;
  return getKnockoutState();
}

export function subscribeToKnockouts(onUpdate) {
  if (USE_MOCK) {
    return () => {};
  }

  const channel = supabasePublic
    .channel('knockout-tables-sync')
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
