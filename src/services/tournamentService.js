import { callApi } from './api';
import { getStoredSession } from './authService';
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

function parseCourtNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const match = String(raw).match(/\d+/);
  return match ? Number(match[0]) : 0;
}

function parseBoolean(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes' || lower === '1') return true;
    if (lower === 'false' || lower === 'no' || lower === '0') return false;
  }
  if (typeof val === 'number') return val !== 0;
  return fallback;
}

function normalizeStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'live' || s === 'in_progress' || s === 'ongoing') return 'Live';
  if (s === 'completed' || s === 'finished' || s === 'done') return 'Completed';
  return 'Upcoming';
}

function normalizeTeamRef(rawTeam, fallbackName, fallbackPlayers) {
  if (rawTeam && typeof rawTeam === 'object') {
    const p1 = rawTeam.player1 ?? rawTeam.player_1 ?? '';
    const p2 = rawTeam.player2 ?? rawTeam.player_2 ?? '';
    return {
      ...rawTeam,
      id: rawTeam.id ?? rawTeam.team_id ?? rawTeam.teamId ?? null,
      name: String(
        rawTeam.name ?? rawTeam.team_name ?? rawTeam.teamName ?? fallbackName ?? 'TBD'
      ),
      player1: p1,
      player2: p2,
    };
  }
  if (typeof rawTeam === 'string' && rawTeam.trim()) {
    return {
      name: rawTeam.trim(),
      players: fallbackPlayers || '',
    };
  }
  if (fallbackName) {
    return {
      name: String(fallbackName),
      players: fallbackPlayers || '',
    };
  }
  return null;
}

function normalizeMatch(m) {
  if (!m || typeof m !== 'object') return null;
  const teamA = normalizeTeamRef(
    m.teamA ?? m.team_a,
    m.teamAName ?? m.team_a_name ?? m.team_a,
    m.teamAPlayers ?? m.team_a_players
  );
  const teamB = normalizeTeamRef(
    m.teamB ?? m.team_b,
    m.teamBName ?? m.team_b_name ?? m.team_b,
    m.teamBPlayers ?? m.team_b_players
  );
  const winner = normalizeTeamRef(
    m.winner,
    m.winnerName ?? m.winner_name,
    ''
  );

  const teamAId = m.teamAId ?? m.team_a_id ?? teamA?.id ?? null;
  const teamBId = m.teamBId ?? m.team_b_id ?? teamB?.id ?? null;
  const winnerId = m.winnerId ?? m.winner_team_id ?? winner?.id ?? null;

  return {
    ...m,
    id: String(m.id ?? m.matchId ?? m.match_id ?? ''),
    round: Number(m.round ?? 1) || 1,
    courtId: parseCourtNumber(m.courtId ?? m.court_id ?? m.court),
    teamAId,
    teamBId,
    winnerId: winnerId === '' ? null : winnerId,
    scoreA: Number(m.scoreA ?? m.score_a ?? 0) || 0,
    scoreB: Number(m.scoreB ?? m.score_b ?? 0) || 0,
    status: normalizeStatus(m.status),
    teamA,
    teamB,
    winner,
    lastUpdated:
      m.lastUpdated ?? m.last_updated ?? m.updated_at ?? m.updatedAt ?? null,
  };
}

function normalizeLeaderboardEntry(row, index) {
  if (!row || typeof row !== 'object') return null;
  const teamId = row.teamId ?? row.team_id ?? row.id ?? index + 1;
  const teamName = String(
    row.teamName ?? row.team_name ?? row.name ?? `Team ${teamId}`
  );
  const player1 = String(row.player1 ?? row.player_1 ?? '').trim();
  const player2 = String(row.player2 ?? row.player_2 ?? '').trim();
  const playersLabel =
    row.playersLabel ||
    [player1, player2].filter(Boolean).join(' & ') ||
    '—';
  const pointsScored = Number(row.pointsScored ?? row.points_scored ?? 0) || 0;
  const pointsConceded =
    Number(row.pointsConceded ?? row.points_conceded ?? 0) || 0;

  return {
    rank: Number(row.rank ?? index + 1),
    teamId,
    teamNumber: Number(row.teamNumber ?? row.team_number ?? parseCourtNumber(teamId)) || index + 1,
    teamName,
    player1,
    player2,
    playersLabel,
    matchesPlayed: Number(row.matchesPlayed ?? row.matches_played ?? 0) || 0,
    wins: Number(row.wins ?? 0) || 0,
    losses: Number(row.losses ?? 0) || 0,
    pointsScored,
    pointsConceded,
    pointDifference:
      row.pointDifference !== undefined
        ? Number(row.pointDifference) || 0
        : row.point_difference !== undefined
          ? Number(row.point_difference) || 0
          : pointsScored - pointsConceded,
  };
}

function normalizeTeam(rawTeam, index, leaderboardById) {
  const id = rawTeam.id ?? rawTeam.team_id ?? rawTeam.teamId ?? index + 1;
  const number =
    Number(rawTeam.number ?? rawTeam.team_number ?? parseCourtNumber(id)) ||
    index + 1;
  const standing = leaderboardById.get(String(id));

  return {
    id,
    number,
    name: String(rawTeam.name ?? rawTeam.team_name ?? `Team ${number}`),
    player1: String(rawTeam.player1 ?? rawTeam.player_1 ?? 'TBD'),
    player2: String(rawTeam.player2 ?? rawTeam.player_2 ?? 'TBD'),
    matchesPlayed:
      Number(rawTeam.matchesPlayed ?? rawTeam.matches_played ?? standing?.matchesPlayed ?? 0) ||
      0,
    wins: Number(rawTeam.wins ?? standing?.wins ?? 0) || 0,
    losses: Number(rawTeam.losses ?? standing?.losses ?? 0) || 0,
  };
}

function normalizeReferee(rawRef, index) {
  return {
    id: String(rawRef.id ?? rawRef.referee_id ?? `REF-${index + 1}`),
    name: String(
      rawRef.name ?? rawRef.display_name ?? rawRef.referee_name ?? 'Referee'
    ),
    email: String(rawRef.email ?? ''),
    courtId: parseCourtNumber(
      rawRef.courtId ?? rawRef.assigned_court ?? rawRef.court
    ),
    role: String(rawRef.role ?? 'Court Referee'),
    active: parseBoolean(rawRef.active, true),
  };
}

function normalizeSettings(raw = {}) {
  return {
    tournamentName: String(
      raw.tournamentName ?? raw.tournament_name ?? INITIAL_SETTINGS.tournamentName
    ),
    subtitle: String(
      raw.subtitle ?? raw.tournament_subtitle ?? INITIAL_SETTINGS.subtitle
    ),
    venue: String(raw.venue ?? INITIAL_SETTINGS.venue),
    totalCourts:
      Number(raw.totalCourts ?? raw.total_courts ?? INITIAL_SETTINGS.totalCourts) ||
      3,
    totalRounds:
      Number(raw.totalRounds ?? raw.total_rounds ?? INITIAL_SETTINGS.totalRounds) ||
      5,
    scoringRuleLabel: String(
      raw.scoringRuleLabel ??
        raw.scoring_rule_label ??
        INITIAL_SETTINGS.scoringRuleLabel
    ),
    scoringRuleNote: String(
      raw.scoringRuleNote ??
        raw.scoring_rule_note ??
        INITIAL_SETTINGS.scoringRuleNote
    ),
    allowScoreCorrection: parseBoolean(
      raw.allowScoreCorrection ?? raw.allow_score_correction,
      true
    ),
    publicRefreshIntervalSec:
      Number(
        raw.publicRefreshIntervalSec ??
          raw.public_refresh_interval_sec ??
          INITIAL_SETTINGS.publicRefreshIntervalSec
      ) || 5,
  };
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
  const teamA = teamMap.get(match.teamAId) || null;
  const teamB = teamMap.get(match.teamBId) || null;
  const winner = match.winnerId ? teamMap.get(match.winnerId) || null : null;
  return {
    ...match,
    teamA,
    teamB,
    winner,
  };
}

function computeMockTeamStandings(db) {
  const statsMap = new Map();

  db.teams.forEach((team) => {
    statsMap.set(team.id, {
      ...team,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      pointsScored: 0,
      pointsConceded: 0,
      pointDifference: 0,
    });
  });

  db.matches
    .filter((m) => m.status === 'Completed')
    .forEach((m) => {
      const teamA = statsMap.get(m.teamAId);
      const teamB = statsMap.get(m.teamBId);
      if (!teamA || !teamB) return;

      const sA = Number(m.scoreA) || 0;
      const sB = Number(m.scoreB) || 0;

      teamA.matchesPlayed += 1;
      teamB.matchesPlayed += 1;
      teamA.pointsScored += sA;
      teamA.pointsConceded += sB;
      teamB.pointsScored += sB;
      teamB.pointsConceded += sA;

      if (m.winnerId === m.teamAId) {
        teamA.wins += 1;
        teamB.losses += 1;
      } else if (m.winnerId === m.teamBId) {
        teamB.wins += 1;
        teamA.losses += 1;
      }
    });

  const teamsWithStats = Array.from(statsMap.values()).map((t) => ({
    ...t,
    pointDifference: t.pointsScored - t.pointsConceded,
  }));

  const sorted = [...teamsWithStats].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.pointDifference !== a.pointDifference) return b.pointDifference - a.pointDifference;
    if (b.pointsScored !== a.pointsScored) return b.pointsScored - a.pointsScored;
    return a.number - b.number;
  });

  const leaderboard = sorted.map((entry, idx) => ({
    rank: idx + 1,
    teamId: entry.id,
    teamNumber: entry.number,
    teamName: entry.name,
    player1: entry.player1,
    player2: entry.player2,
    playersLabel: `${entry.player1} & ${entry.player2}`,
    matchesPlayed: entry.matchesPlayed,
    wins: entry.wins,
    losses: entry.losses,
    pointsScored: entry.pointsScored,
    pointsConceded: entry.pointsConceded,
    pointDifference: entry.pointDifference,
  }));

  return { teamsWithStats, leaderboard };
}

function buildCourtSnapshots(enrichedMatches, totalCourts = 3) {
  const courts = [];
  for (let courtId = 1; courtId <= totalCourts; courtId += 1) {
    const courtMatches = enrichedMatches.filter((m) => m.courtId === courtId);
    const liveMatch = courtMatches.find((m) => m.status === 'Live') || null;
    const nextMatch = courtMatches.find((m) => m.status === 'Upcoming') || null;
    const lastCompleted =
      [...courtMatches]
        .filter((m) => m.status === 'Completed')
        .sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0))[0] ||
      null;

    courts.push({
      courtId,
      courtName: `Court ${courtId}`,
      currentMatch: liveMatch || nextMatch || lastCompleted || null,
      liveMatch,
      nextMatch,
      lastCompleted,
    });
  }
  return courts;
}

export async function getTeams() {
  if (USE_MOCK) {
    await delay(180);
    const db = loadMockDb();
    const { teamsWithStats } = computeMockTeamStandings(db);
    return teamsWithStats;
  }

  const [teamsRes, leaderboard] = await Promise.all([
    callApi('getTeams'),
    getLeaderboard().catch(() => []),
  ]);

  const rawTeams = Array.isArray(teamsRes)
    ? teamsRes
    : Array.isArray(teamsRes?.teams)
      ? teamsRes.teams
      : [];
  const leaderboardById = new Map(
    leaderboard.map((entry) => [String(entry.teamId), entry])
  );

  return rawTeams.map((t, idx) => normalizeTeam(t, idx, leaderboardById));
}

export async function getMatches(filters = {}) {
  if (USE_MOCK) {
    await delay(180);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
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

  const data = await callApi('getMatches', filters);
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.matches)
      ? data.matches
      : [];
  let list = rawList.map(normalizeMatch).filter(Boolean);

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

export async function getMatchById(matchId) {
  if (USE_MOCK) {
    await delay(150);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
    const found = db.matches.find((m) => m.id === matchId);
    if (!found) throw new Error(`Match ${matchId} not found.`);
    return enrichMatch(found, teamMap);
  }

  const allMatches = await getMatches();
  const found = allMatches.find((m) => m.id === String(matchId));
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
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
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

  // Code.js expects `params.court`
  const data = await callApi('getMatchesByCourt', { court: numericCourtId });
  const rawMatches = Array.isArray(data)
    ? data
    : Array.isArray(data?.matches)
      ? data.matches
      : Array.isArray(data?.data)
        ? data.data
        : [];
  return {
    courtId: Number(data?.courtId ?? data?.court) || numericCourtId,
    matches: rawMatches.map(normalizeMatch).filter(Boolean),
    referees: Array.isArray(data?.referees) ? data.referees : [],
  };
}

export async function getSettings() {
  if (USE_MOCK) {
    await delay(160);
    const db = loadMockDb();
    return clone(db.settings);
  }

  const data = await callApi('getSettings');
  return normalizeSettings(data?.settings ?? data ?? {});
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

  const data = await callApi('updateSettings', payload);
  return normalizeSettings(data?.settings ?? data ?? payload);
}

export async function getDashboard() {
  if (USE_MOCK) {
    await delay(200);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
    const enrichedMatches = db.matches.map((m) => enrichMatch(m, teamMap));
    const { leaderboard } = computeMockTeamStandings(db);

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

  const [dashData, leaderboard, settings] = await Promise.all([
    callApi('getDashboard'),
    getLeaderboard().catch(() => []),
    getSettings().catch(() => normalizeSettings({})),
  ]);

  const rawCourtMatches = Array.isArray(dashData?.courts)
    ? dashData.courts.flatMap((c) =>
        Array.isArray(c.matches)
          ? c.matches.map(normalizeMatch).filter(Boolean)
          : c.currentMatch
            ? [normalizeMatch(c.currentMatch)].filter(Boolean)
            : []
      )
    : [];

  const totalCourts =
    Number(dashData?.summary?.totalCourts ?? settings.totalCourts) || 3;
  const courts = buildCourtSnapshots(rawCourtMatches, totalCourts);

  const completedMatches = rawCourtMatches.filter((m) => m.status === 'Completed');
  const recentResults = [...completedMatches]
    .sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0))
    .slice(0, 5);

  return {
    settings,
    summary: {
      totalTeams: Number(dashData?.summary?.totalTeams ?? dashData?.total_teams ?? 0),
      totalMatches: Number(
        dashData?.summary?.totalMatches ?? dashData?.total_matches ?? rawCourtMatches.length
      ),
      completedMatches: Number(
        dashData?.summary?.completedMatches ??
          dashData?.completed_matches ??
          completedMatches.length
      ),
      liveMatches: Number(
        dashData?.summary?.liveMatches ??
          dashData?.live_matches ??
          rawCourtMatches.filter((m) => m.status === 'Live').length
      ),
      upcomingMatches: Number(
        dashData?.summary?.upcomingMatches ??
          dashData?.upcoming_matches ??
          rawCourtMatches.filter((m) => m.status === 'Upcoming').length
      ),
      totalCourts,
    },
    courts,
    recentResults,
    leaderboardPreview: leaderboard.slice(0, 5),
  };
}

export async function updateScore(matchId, { scoreA, scoreB }) {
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
      if (current.status === 'Completed') {
        throw new Error('Referees cannot edit a completed match.');
      }
    }

    if (current.status === 'Completed' && !db.settings.allowScoreCorrection) {
      throw new Error('Score correction for completed matches is disabled in settings.');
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
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
    return enrichMatch(db.matches[index], teamMap);
  }

  const data = await callApi('updateScore', {
    matchId,
    scoreA: parsedA,
    scoreB: parsedB,
  });
  return normalizeMatch({
    ...(data?.match ?? data),
    lastUpdated: new Date().toISOString(),
  });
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
      if (current.status === 'Completed') {
        throw new Error('This match has already been completed.');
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
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
    return enrichMatch(db.matches[index], teamMap);
  }

  // Ensure the sheet holds the latest scores before Code.js completeMatch evaluates them
  if (payload.scoreA !== undefined && payload.scoreB !== undefined) {
    await updateScore(matchId, {
      scoreA: payload.scoreA,
      scoreB: payload.scoreB,
    });
  }

  const data = await callApi('completeMatch', { matchId });
  return normalizeMatch({
    ...(data?.match ?? data),
    scoreA: payload.scoreA,
    scoreB: payload.scoreB,
    status: 'Completed',
    lastUpdated: new Date().toISOString(),
  });
}

export async function getLeaderboard() {
  if (USE_MOCK) {
    await delay(180);
    const db = loadMockDb();
    const { leaderboard } = computeMockTeamStandings(db);
    return leaderboard;
  }

  const data = await callApi('getLeaderboard');
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.leaderboard)
      ? data.leaderboard
      : [];
  return rawList.map(normalizeLeaderboardEntry).filter(Boolean);
}

export async function getReferees() {
  if (USE_MOCK) {
    await delay(160);
    const db = loadMockDb();
    return clone(db.referees);
  }

  const data = await callApi('getReferees');
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.referees)
      ? data.referees
      : [];
  return rawList.map(normalizeReferee);
}

export async function getPublicScoreboard() {
  if (USE_MOCK) {
    await delay(150);
    const db = loadMockDb();
    const teamMap = new Map(db.teams.map((t) => [t.id, t]));
    const enrichedMatches = db.matches.map((m) => enrichMatch(m, teamMap));
    const { leaderboard } = computeMockTeamStandings(db);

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
      courts: buildCourtSnapshots(enrichedMatches, db.settings.totalCourts),
      upcomingMatches: upcomingMatches.slice(0, 6),
      recentCompleted: recentCompleted.slice(0, 6),
      leaderboard,
    };
  }

  const data = await callApi('getPublicScoreboard', {}, { skipAuth: true });
  const settings = normalizeSettings(data?.settings ?? {});
  const matches = Array.isArray(data?.matches)
    ? data.matches.map(normalizeMatch).filter(Boolean)
    : [];
  const leaderboard = Array.isArray(data?.leaderboard)
    ? data.leaderboard.map(normalizeLeaderboardEntry).filter(Boolean)
    : [];

  const liveMatches = matches.filter((m) => m.status === 'Live');
  const upcomingMatches = matches.filter((m) => m.status === 'Upcoming');
  const recentCompleted = [...matches]
    .filter((m) => m.status === 'Completed')
    .sort((a, b) => new Date(b.lastUpdated || 0) - new Date(a.lastUpdated || 0));

  return {
    tournamentName: data?.tournamentName ?? settings.tournamentName,
    subtitle: data?.subtitle ?? settings.subtitle,
    venue: data?.venue ?? settings.venue,
    lastSyncedAt: new Date().toISOString(),
    liveCount: data?.liveCount ?? liveMatches.length,
    completedCount: data?.completedCount ?? recentCompleted.length,
    totalMatches: data?.totalMatches ?? matches.length,
    courts: Array.isArray(data?.courts)
      ? data.courts
      : buildCourtSnapshots(matches, settings.totalCourts),
    upcomingMatches: Array.isArray(data?.upcomingMatches)
      ? data.upcomingMatches.map(normalizeMatch).filter(Boolean)
      : upcomingMatches.slice(0, 6),
    recentCompleted: Array.isArray(data?.recentCompleted)
      ? data.recentCompleted.map(normalizeMatch).filter(Boolean)
      : recentCompleted.slice(0, 6),
    leaderboard,
  };
}
