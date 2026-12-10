import { supabase } from '../lib/supabaseClient';
import { canManageKnockoutDraws } from './knockoutHelpers';
import { getStoredSession } from './authService';
import { getLeaderboard } from './leaderboardService';
import { getPublicScoreboard } from './publicScoreboardService';
import {
  buildCourtSnapshots,
  computeStandingsFromData,
  fetchMatchesWithJoin,
  normalizeMatch,
  normalizeReferee,
  normalizeSettings,
  normalizeStatus,
  normalizeTeam,
  parseCourtNumber,
} from './normalizers';
import {
  INITIAL_MATCHES,
  INITIAL_REFEREES,
  INITIAL_SETTINGS,
  INITIAL_TEAMS,
} from '../data/mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const MOCK_STORE_KEY = 'shuttleos_mock_db_v1';

function delay(ms = 220) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadMockDb() {
  try {
    const raw = sessionStorage.getItem(MOCK_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.teams && parsed?.matches && parsed?.referees && parsed?.settings) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }

  const seed = {
    teams: clone(INITIAL_TEAMS),
    matches: clone(INITIAL_MATCHES),
    referees: clone(INITIAL_REFEREES),
    settings: clone(INITIAL_SETTINGS),
  };
  saveMockDb(seed);
  return seed;
}

function saveMockDb(db) {
  try {
    sessionStorage.setItem(MOCK_STORE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function enrichMatch(match, teamMap) {
  const teamA = teamMap.get(String(match.teamAId ?? match.team_a_id)) || null;
  const teamB = teamMap.get(String(match.teamBId ?? match.team_b_id)) || null;
  const winnerKey = match.winnerId ?? match.winner_team_id;
  const winner = winnerKey ? teamMap.get(String(winnerKey)) || null : null;
  return {
    ...match,
    teamA,
    teamB,
    winner,
  };
}

export { getLeaderboard, getPublicScoreboard };

export async function getQuarterFinalOverview() {
  const scoreboard = await getPublicScoreboard();
  return scoreboard.quarterFinals;
}

export async function getTeams() {
  if (USE_MOCK) {
    await delay(180);
    const db = loadMockDb();
    const { teamsWithStats } = computeStandingsFromData(db.teams, db.matches);
    return teamsWithStats;
  }

  const [teamsRes, leaderboard] = await Promise.all([
    supabase.from('teams').select('*').order('team_number'),
    getLeaderboard().catch(() => []),
  ]);

  if (teamsRes.error) throw teamsRes.error;

  const leaderboardById = new Map(
    leaderboard.map((entry) => [String(entry.teamId), entry])
  );

  return (teamsRes.data || []).map((t, idx) =>
    normalizeTeam(t, idx, leaderboardById)
  );
}

export async function getMatches(filters = {}) {
  if (USE_MOCK) {
    await delay(180);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    let list = db.matches.map((m) => enrichMatch(m, teamMap));

    if (filters.status && filters.status !== 'All') {
      list = list.filter((m) => m.status === filters.status);
    }
    if (filters.courtId && filters.courtId !== 'All') {
      list = list.filter((m) => m.courtId === Number(filters.courtId));
    }
    if (filters.round && filters.round !== 'All') {
      list = list.filter((m) => m.round === Number(filters.round));
    }
    return list;
  }

  return fetchMatchesWithJoin(supabase, filters);
}

export async function getMatchById(matchId) {
  if (USE_MOCK) {
    await delay(150);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    const found = db.matches.find((m) => m.id === matchId);
    if (!found) throw new Error(`Match ${matchId} not found.`);
    return enrichMatch(found, teamMap);
  }

  const matches = await fetchMatchesWithJoin(supabase);
  const found = matches.find((m) => String(m.id) === String(matchId));
  if (!found) throw new Error(`Match ${matchId} not found.`);
  return found;
}

export async function getMatchesByCourt(courtId) {
  const numericCourtId = parseCourtNumber(courtId);
  if (USE_MOCK) {
    await delay(180);
    const session = getStoredSession();
    if (
      session?.user?.role === 'referee' &&
      Number(session.user.courtId) !== numericCourtId
    ) {
      throw new Error(
        `Access denied. You are assigned to Court ${session.user.courtId} and cannot access Court ${numericCourtId}.`
      );
    }

    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    const courtMatches = db.matches
      .filter((m) => m.courtId === numericCourtId)
      .map((m) => enrichMatch(m, teamMap));

    const courtReferees = db.referees.filter((r) => r.courtId === numericCourtId);
    return {
      courtId: numericCourtId,
      matches: courtMatches,
      referees: courtReferees,
    };
  }

  const session = getStoredSession();
  if (
    session?.user?.role === 'referee' &&
    Number(session.user.courtId) !== numericCourtId
  ) {
    throw new Error(
      `Access denied. You are assigned to Court ${session.user.courtId} and cannot access Court ${numericCourtId}.`
    );
  }

  const [matches, refereesRes] = await Promise.all([
    fetchMatchesWithJoin(supabase, { courtId: numericCourtId }),
    supabase
      .from('referees')
      .select('*')
      .eq('assigned_court', numericCourtId)
      .order('name'),
  ]);

  return {
    courtId: numericCourtId,
    matches,
    referees: (refereesRes.data || []).map(normalizeReferee),
  };
}

export async function getSettings() {
  if (USE_MOCK) {
    await delay(160);
    const db = loadMockDb();
    return clone(db.settings);
  }

  const { data, error } = await supabase.from('settings').select('*');
  if (error) throw error;

  const map = {};
  (data || []).forEach((row) => {
    map[row.key] = row.value;
  });

  return normalizeSettings(map);
}

export async function updateSettings(payload) {
  if (USE_MOCK) {
    await delay(240);
    const session = getStoredSession();
    if (session?.user?.role !== 'admin') {
      throw new Error('Only tournament administrators can update settings.');
    }
    const db = loadMockDb();
    db.settings = {
      ...db.settings,
      ...payload,
    };
    saveMockDb(db);
    return clone(db.settings);
  }

  const session = getStoredSession();
  if (session?.user?.role !== 'admin') {
    throw new Error('Only tournament administrators can update settings.');
  }

  const rows = [
    { key: 'tournament_name', value: String(payload.tournamentName ?? '') },
    { key: 'subtitle', value: String(payload.subtitle ?? '') },
    { key: 'venue', value: String(payload.venue ?? '') },
    { key: 'scoring_rule_label', value: String(payload.scoringRuleLabel ?? '') },
    { key: 'scoring_rule_note', value: String(payload.scoringRuleNote ?? '') },
    {
      key: 'allow_score_correction',
      value: String(Boolean(payload.allowScoreCorrection)),
    },
    {
      key: 'public_refresh_interval_sec',
      value: String(Number(payload.publicRefreshIntervalSec) || 5),
    },
  ];

  const { error } = await supabase
    .from('settings')
    .upsert(rows, { onConflict: 'key' });

  if (error) throw error;

  return getSettings();
}

export async function getDashboard() {
  if (USE_MOCK) {
    await delay(200);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    const enrichedMatches = db.matches.map((m) => enrichMatch(m, teamMap));
    const { leaderboard } = computeStandingsFromData(db.teams, db.matches);

    const completedMatches = enrichedMatches.filter((m) => m.status === 'Completed');
    const liveMatches = enrichedMatches.filter((m) => m.status === 'Live');
    const upcomingMatches = enrichedMatches.filter((m) => m.status === 'Upcoming');

    const recentResults = [...completedMatches]
      .sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated))
      .slice(0, 5);

    return {
      settings: clone(db.settings),
      summary: {
        totalTeams: db.teams.length,
        totalMatches: enrichedMatches.length,
        completedMatches: completedMatches.length,
        liveMatches: liveMatches.length,
        upcomingMatches: upcomingMatches.length,
        totalCourts: db.settings.totalCourts,
      },
      courts: buildCourtSnapshots(enrichedMatches, db.settings.totalCourts),
      recentResults,
      leaderboardPreview: leaderboard.slice(0, 5),
    };
  }

  const [matches, teamsRes, leaderboard, settings] = await Promise.all([
    fetchMatchesWithJoin(supabase),
    supabase.from('teams').select('id', { count: 'exact', head: true }),
    getLeaderboard(),
    getSettings().catch(() => normalizeSettings({})),
  ]);

  const completedMatches = matches.filter((m) => m.status === 'Completed');
  const liveMatches = matches.filter((m) => m.status === 'Live');
  const upcomingMatches = matches.filter((m) => m.status === 'Upcoming');
  const recentResults = [...completedMatches]
    .sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0))
    .slice(0, 5);

  return {
    settings,
    summary: {
      totalTeams: teamsRes.count ?? leaderboard.length,
      totalMatches: matches.length,
      completedMatches: completedMatches.length,
      liveMatches: liveMatches.length,
      upcomingMatches: upcomingMatches.length,
      totalCourts: settings.totalCourts,
    },
    courts: buildCourtSnapshots(matches, settings.totalCourts),
    recentResults,
    leaderboardPreview: leaderboard.slice(0, 5),
  };
}

export async function updateScore(matchId, scorePayloadOrA, maybeScoreB) {
  const parsedA =
    typeof scorePayloadOrA === 'object'
      ? Number(scorePayloadOrA.scoreA)
      : Number(scorePayloadOrA);
  const parsedB =
    typeof scorePayloadOrA === 'object'
      ? Number(scorePayloadOrA.scoreB)
      : Number(maybeScoreB);

  if (
    !Number.isInteger(parsedA) ||
    !Number.isInteger(parsedB) ||
    parsedA < 0 ||
    parsedB < 0
  ) {
    throw new Error('Scores must be non-negative whole integers.');
  }

  if (USE_MOCK) {
    await delay(220);
    const session = getStoredSession();
    const db = loadMockDb();
    const index = db.matches.findIndex((m) => m.id === matchId);
    if (index === -1) throw new Error(`Match ${matchId} not found.`);

    const current = db.matches[index];

    if (session?.user?.role === 'referee') {
      if (Number(session.user.courtId) !== current.courtId) {
        throw new Error('Referees can only update scores for their assigned court.');
      }
    }

    let nextWinnerId = current.winnerId;
    let nextStatus = current.status;

    if (current.status === 'Completed') {
      if (parsedA === parsedB) {
        throw new Error('A completed match cannot end in a tie.');
      }
      nextWinnerId = parsedA > parsedB ? current.teamAId : current.teamBId;
    } else {
      nextStatus = 'Live';
    }

    db.matches[index] = {
      ...current,
      scoreA: parsedA,
      scoreB: parsedB,
      status: nextStatus,
      winnerId: nextWinnerId,
      lastUpdated: new Date().toISOString(),
    };

    saveMockDb(db);
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    return enrichMatch(db.matches[index], teamMap);
  }

  const { data: current, error: fetchError } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .single();

  if (fetchError || !current) throw fetchError || new Error('Match not found.');

  const isCompleted = normalizeStatus(current.status) === 'Completed';
  if (isCompleted && parsedA === parsedB) {
    throw new Error('A completed match cannot end in a tie.');
  }

  // Primary path for active/upcoming matches: Supabase RPC `update_match_score`
  if (!isCompleted) {
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      'update_match_score',
      {
        p_match_id: matchId,
        p_score_a: parsedA,
        p_score_b: parsedB,
      }
    );

    if (!rpcError) {
      if (rpcData && typeof rpcData === 'object') {
        const normalized = normalizeMatch(rpcData);
        if (normalized?.teamA && normalized?.teamB) return normalized;
      }
      return getMatchById(matchId);
    }

    const isMissingRpc =
      rpcError.code === 'PGRST202' || rpcError.code === '42883';
    if (!isMissingRpc) {
      throw rpcError;
    }
  }

  const { error: updateError } = await supabase
    .from('matches')
    .update({
      score_a: parsedA,
      score_b: parsedB,
      status: isCompleted ? 'completed' : 'live',
      winner_team_id: isCompleted
        ? parsedA > parsedB
          ? current.team_a_id
          : current.team_b_id
        : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', matchId);

  if (updateError) throw updateError;
  return getMatchById(matchId);
}

export async function completeMatch(matchId, payload = {}) {
  if (USE_MOCK) {
    await delay(260);
    const session = getStoredSession();
    const db = loadMockDb();
    const index = db.matches.findIndex((m) => m.id === matchId);
    if (index === -1) throw new Error(`Match ${matchId} not found.`);

    const current = db.matches[index];

    if (session?.user?.role === 'referee') {
      if (Number(session.user.courtId) !== current.courtId) {
        throw new Error('Referees can only complete matches on their assigned court.');
      }
    }

    const finalA =
      payload.scoreA !== undefined ? Number(payload.scoreA) : Number(current.scoreA);
    const finalB =
      payload.scoreB !== undefined ? Number(payload.scoreB) : Number(current.scoreB);

    if (
      !Number.isInteger(finalA) ||
      !Number.isInteger(finalB) ||
      finalA < 0 ||
      finalB < 0
    ) {
      throw new Error('Final scores must be non-negative whole integers.');
    }

    if (finalA === finalB) {
      throw new Error('A match cannot be completed with tied scores.');
    }

    const winnerId = finalA > finalB ? current.teamAId : current.teamBId;

    db.matches[index] = {
      ...current,
      scoreA: finalA,
      scoreB: finalB,
      winnerId,
      status: 'Completed',
      lastUpdated: new Date().toISOString(),
    };

    saveMockDb(db);
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    return enrichMatch(db.matches[index], teamMap);
  }

  // Persist current scores first if supplied so `complete_match` RPC sees the latest score
  if (payload.scoreA !== undefined && payload.scoreB !== undefined) {
    const finalA = Number(payload.scoreA);
    const finalB = Number(payload.scoreB);
    if (finalA === finalB) {
      throw new Error('A match cannot be completed with tied scores.');
    }
    await updateScore(matchId, { scoreA: finalA, scoreB: finalB });
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    'complete_match',
    { p_match_id: matchId }
  );

  if (!rpcError) {
    if (rpcData && typeof rpcData === 'object') {
      const normalized = normalizeMatch(rpcData);
      if (normalized?.teamA && normalized?.teamB) return normalized;
    }
    return getMatchById(matchId);
  }

  const isMissingRpc =
    rpcError.code === 'PGRST202' || rpcError.code === '42883';
  if (!isMissingRpc) {
    throw rpcError;
  }

  const { data: current, error: fetchError } = await supabase
    .from('matches')
    .select('*')
    .eq('id', matchId)
    .single();

  if (fetchError || !current) throw fetchError || new Error('Match not found.');

  const finalA =
    payload.scoreA !== undefined ? Number(payload.scoreA) : Number(current.score_a);
  const finalB =
    payload.scoreB !== undefined ? Number(payload.scoreB) : Number(current.score_b);

  if (finalA === finalB) {
    throw new Error('A match cannot be completed with tied scores.');
  }

  const { error: updateError } = await supabase
    .from('matches')
    .update({
      score_a: finalA,
      score_b: finalB,
      winner_team_id: finalA > finalB ? current.team_a_id : current.team_b_id,
      status: 'completed',
      updated_at: new Date().toISOString(),
    })
    .eq('id', matchId);

  if (updateError) throw updateError;
  return getMatchById(matchId);
}

export async function resetMatch(matchId) {
  const session = getStoredSession();
  if (!canManageKnockoutDraws(session?.user)) {
    throw new Error('Only Referee 1 (Khanjan) or Tournament Admin can reset matches.');
  }

  if (USE_MOCK) {
    await delay(200);
    const db = loadMockDb();
    const index = db.matches.findIndex((m) => m.id === matchId);
    if (index === -1) throw new Error(`Match ${matchId} not found.`);

    db.matches[index] = {
      ...db.matches[index],
      scoreA: 0,
      scoreB: 0,
      winnerId: null,
      status: 'Upcoming',
      lastUpdated: new Date().toISOString(),
    };
    saveMockDb(db);
    const teamMap = new Map(db.teams.map((t) => [String(t.id), t]));
    return enrichMatch(db.matches[index], teamMap);
  }

  const { error } = await supabase
    .from('matches')
    .update({
      score_a: 0,
      score_b: 0,
      winner_team_id: null,
      status: 'upcoming',
      updated_at: new Date().toISOString(),
    })
    .eq('id', matchId);

  if (error) throw error;
  return getMatchById(matchId);
}

export async function getReferees() {
  if (USE_MOCK) {
    await delay(160);
    const db = loadMockDb();
    return clone(db.referees);
  }

  const { data, error } = await supabase
    .from('referees')
    .select('*')
    .order('assigned_court', { ascending: true });

  if (!error && Array.isArray(data) && data.length > 0) {
    return data.map(normalizeReferee);
  }

  // Fallback: read referees from `profiles` table if `referees` table is empty or absent
  const profilesRes = await supabase
    .from('profiles')
    .select('*')
    .ilike('role', 'referee');

  if (profilesRes.error) {
    if (error) throw error;
    throw profilesRes.error;
  }

  return (profilesRes.data || []).map(normalizeReferee);
}
