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

function buildCourtSnapshots(enrichedMatches, totalCourts) {
  const courts = [];
  for (let courtId = 1; courtId <= totalCourts; courtId += 1) {
    const courtMatches = enrichedMatches.filter((m) => m.courtId === courtId);
    const liveMatch = courtMatches.find((m) => m.status === 'Live') || null;
    const nextMatch = courtMatches.find((m) => m.status === 'Upcoming') || null;
    const lastCompleted =
      [...courtMatches]
        .filter((m) => m.status === 'Completed')
        .sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated))[0] || null;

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

  const data = await callApi('getTeams');
  return data?.teams ?? data;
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
  return data?.matches ?? data;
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

  const data = await callApi('getMatchById', { matchId });
  return data?.match ?? data;
}

export async function getMatchesByCourt(courtId) {
  const numericCourtId = Number(courtId);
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

  return callApi('getMatchesByCourt', { courtId: numericCourtId });
}

export async function getSettings() {
  if (USE_MOCK) {
    await delay(160);
    const db = loadMockDb();
    return clone(db.settings);
  }

  const data = await callApi('getSettings');
  return data?.settings ?? data;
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
  return data?.settings ?? data;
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

  return callApi('getDashboard');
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
  return data?.match ?? data;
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

  const data = await callApi('completeMatch', {
    matchId,
    ...payload,
  });
  return data?.match ?? data;
}

export async function getLeaderboard() {
  if (USE_MOCK) {
    await delay(180);
    const db = loadMockDb();
    const { leaderboard } = computeMockTeamStandings(db);
    return leaderboard;
  }

  const data = await callApi('getLeaderboard');
  return data?.leaderboard ?? data;
}

export async function getReferees() {
  if (USE_MOCK) {
    await delay(160);
    const db = loadMockDb();
    return clone(db.referees);
  }

  const data = await callApi('getReferees');
  return data?.referees ?? data;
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

  return callApi('getPublicScoreboard', {}, { skipAuth: true });
}
