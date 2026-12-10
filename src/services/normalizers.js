import { INITIAL_SETTINGS, TEAM_GROUP_BY_NUMBER } from '../data/mockData';

export function parseCourtNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const match = String(raw).match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export function parseBoolean(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes' || lower === '1') return true;
    if (lower === 'false' || lower === 'no' || lower === '0') return false;
  }
  if (typeof val === 'number') return val !== 0;
  return fallback;
}

export function normalizeStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'live' || s === 'in_progress' || s === 'ongoing') return 'Live';
  if (s === 'completed' || s === 'finished' || s === 'done') return 'Completed';
  return 'Upcoming';
}

export function normalizeGroupName(rawGroup) {
  if (!rawGroup) return null;
  const cleaned = String(rawGroup)
    .replace(/group/i, '')
    .trim()
    .toUpperCase();
  if (['A', 'B', 'C', 'D'].includes(cleaned)) return cleaned;
  return cleaned || null;
}

export function normalizeMatchStage(rawMatch) {
  const explicit = String(rawMatch?.stage ?? rawMatch?.match_stage ?? '')
    .trim()
    .toLowerCase();
  if (explicit) return explicit;
  const code = String(
    rawMatch?.match_code ?? rawMatch?.match_id ?? rawMatch?.id ?? ''
  )
    .trim()
    .toUpperCase();
  if (code.startsWith('QF')) return 'quarter_final';
  if (code.startsWith('SF')) return 'semi_final';
  if (code === 'FINAL' || code.startsWith('F1')) return 'final';
  if (Number(rawMatch?.round) === 6) return 'quarter_final';
  return 'group';
}

export function normalizeTeamRef(rawTeam, fallbackName, fallbackPlayers) {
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
      group: normalizeGroupName(
        rawTeam.group ?? rawTeam.group_name ?? rawTeam.pool
      ),
    };
  }
  if (typeof rawTeam === 'string' && rawTeam.trim()) {
    return {
      name: rawTeam.trim(),
      players: fallbackPlayers || '',
      group: null,
    };
  }
  if (fallbackName) {
    return {
      name: String(fallbackName),
      players: fallbackPlayers || '',
      group: null,
    };
  }
  return null;
}

export function normalizeMatch(m) {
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
    displayId: String(m.match_code ?? m.match_id ?? m.id ?? ''),
    stage: normalizeMatchStage(m),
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

export function normalizeTeam(rawTeam, index, leaderboardById) {
  const id = rawTeam.id ?? rawTeam.team_id ?? rawTeam.teamId ?? index + 1;
  const number =
    Number(rawTeam.number ?? rawTeam.team_number ?? parseCourtNumber(id)) ||
    index + 1;
  const standing = leaderboardById?.get(String(id));

  return {
    id,
    number,
    name: String(rawTeam.name ?? rawTeam.team_name ?? `Team ${number}`),
    player1: String(rawTeam.player1 ?? rawTeam.player_1 ?? 'TBD'),
    player2: String(rawTeam.player2 ?? rawTeam.player_2 ?? 'TBD'),
    group: normalizeGroupName(
      rawTeam.group ??
        rawTeam.group_name ??
        rawTeam.pool ??
        standing?.group ??
        TEAM_GROUP_BY_NUMBER[number]
    ),
    matchesPlayed:
      Number(
        rawTeam.matchesPlayed ??
          rawTeam.matches_played ??
          standing?.matchesPlayed ??
          0
      ) || 0,
    wins: Number(rawTeam.wins ?? standing?.wins ?? 0) || 0,
    losses: Number(rawTeam.losses ?? standing?.losses ?? 0) || 0,
  };
}

export function normalizeReferee(rawRef, index) {
  return {
    id: String(rawRef.id ?? rawRef.referee_id ?? `REF-${index + 1}`),
    name: String(
      rawRef.name ??
        rawRef.display_name ??
        rawRef.full_name ??
        rawRef.referee_name ??
        'Referee'
    ),
    email: String(rawRef.email ?? ''),
    courtId: parseCourtNumber(
      rawRef.courtId ??
        rawRef.assigned_court ??
        rawRef.court_id ??
        rawRef.court
    ),
    role: String(rawRef.role ?? 'Court Referee'),
    active: parseBoolean(rawRef.is_active ?? rawRef.active, true),
  };
}

export function normalizeSettings(raw = {}) {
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

export function computeStandingsFromData(teams, matches) {
  const statsMap = new Map();

  teams.forEach((team, idx) => {
    const id = team.id ?? team.team_id ?? idx + 1;
    const number =
      Number(team.number ?? team.team_number ?? parseCourtNumber(id)) || idx + 1;
    statsMap.set(String(id), {
      id,
      number,
      name: String(team.name ?? team.team_name ?? `Team ${number}`),
      player1: String(team.player1 ?? team.player_1 ?? 'TBD'),
      player2: String(team.player2 ?? team.player_2 ?? 'TBD'),
      group: normalizeGroupName(
        team.group ??
          team.group_name ??
          team.pool ??
          TEAM_GROUP_BY_NUMBER[number]
      ),
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      pointsScored: 0,
      pointsConceded: 0,
      pointDifference: 0,
    });
  });

  matches
    .filter((m) => normalizeStatus(m.status) === 'Completed')
    .forEach((m) => {
      const aKey = String(m.teamAId ?? m.team_a_id);
      const bKey = String(m.teamBId ?? m.team_b_id);
      const wKey = String(m.winnerId ?? m.winner_team_id ?? '');

      const teamA = statsMap.get(aKey);
      const teamB = statsMap.get(bKey);
      if (!teamA || !teamB) return;

      const sA = Number(m.scoreA ?? m.score_a) || 0;
      const sB = Number(m.scoreB ?? m.score_b) || 0;

      teamA.matchesPlayed += 1;
      teamB.matchesPlayed += 1;
      teamA.pointsScored += sA;
      teamA.pointsConceded += sB;
      teamB.pointsScored += sB;
      teamB.pointsConceded += sA;

      if (wKey === aKey) {
        teamA.wins += 1;
        teamB.losses += 1;
      } else if (wKey === bKey) {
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
    if (b.pointDifference !== a.pointDifference) {
      return b.pointDifference - a.pointDifference;
    }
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
    group: entry.group,
    matchesPlayed: entry.matchesPlayed,
    wins: entry.wins,
    losses: entry.losses,
    pointsScored: entry.pointsScored,
    pointsConceded: entry.pointsConceded,
    pointDifference: entry.pointDifference,
  }));

  return { teamsWithStats, leaderboard };
}

export function buildCourtSnapshots(enrichedMatches, totalCourts = 3) {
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

export function buildCourtUpcoming(enrichedMatches, totalCourts = 3) {
  const courts = [];
  for (let courtId = 1; courtId <= totalCourts; courtId += 1) {
    const upcoming = enrichedMatches
      .filter((m) => m.courtId === courtId && m.status === 'Upcoming')
      .sort((a, b) => a.round - b.round);

    courts.push({
      courtId,
      courtName: `Court ${courtId}`,
      nextMatch: upcoming[0] || null,
      queue: upcoming.slice(1),
      totalUpcoming: upcoming.length,
    });
  }
  return courts;
}

export function buildQuarterFinalOverview(matches, leaderboard) {
  const groupNames = ['A', 'B', 'C', 'D'];
  const hasGroups = leaderboard.some((entry) =>
    groupNames.includes(entry.group)
  );

  const groupMatches = matches.filter((m) => m.stage === 'group');
  const quarterFinalMatches = matches.filter((m) => m.stage === 'quarter_final');

  const groupStageComplete =
    groupMatches.length > 0 &&
    groupMatches.every((m) => m.status === 'Completed');

  const groups = groupNames.map((groupName) => {
    const members = leaderboard
      .filter((entry) => entry.group === groupName)
      .sort(
        (a, b) =>
          b.wins - a.wins ||
          b.pointDifference - a.pointDifference ||
          b.pointsScored - a.pointsScored ||
          a.teamNumber - b.teamNumber
      )
      .map((entry, idx) => ({
        ...entry,
        groupRank: idx + 1,
        qualified: idx < 2,
      }));

    return {
      groupName,
      teams: members,
      qualifiers: members.slice(0, 2),
    };
  });

  const getQualifier = (groupName, seedIndex) =>
    groups.find((g) => g.groupName === groupName)?.qualifiers[seedIndex] || null;

  const projectedMatchups = hasGroups
    ? [
        {
          id: 'QF1',
          label: 'Quarter-Final 1',
          courtId: 1,
          seedA: 'Group A #1',
          seedB: 'Group B #2',
          teamA: getQualifier('A', 0),
          teamB: getQualifier('B', 1),
        },
        {
          id: 'QF2',
          label: 'Quarter-Final 2',
          courtId: 2,
          seedA: 'Group B #1',
          seedB: 'Group A #2',
          teamA: getQualifier('B', 0),
          teamB: getQualifier('A', 1),
        },
        {
          id: 'QF3',
          label: 'Quarter-Final 3',
          courtId: 3,
          seedA: 'Group C #1',
          seedB: 'Group D #2',
          teamA: getQualifier('C', 0),
          teamB: getQualifier('D', 1),
        },
        {
          id: 'QF4',
          label: 'Quarter-Final 4',
          courtId: 1,
          seedA: 'Group D #1',
          seedB: 'Group C #2',
          teamA: getQualifier('D', 0),
          teamB: getQualifier('C', 1),
        },
      ]
    : [];

  return {
    hasGroups,
    groupStageComplete,
    totalGroupMatches: groupMatches.length,
    completedGroupMatches: groupMatches.filter((m) => m.status === 'Completed')
      .length,
    groups,
    quarterFinalMatches,
    projectedMatchups,
  };
}

export async function fetchMatchesWithJoin(client, filters = {}) {
  const applyFilters = (query) => {
    let q = query.order('round', { ascending: true }).order('court', { ascending: true });
    if (filters.status && filters.status !== 'All') {
      q = q.eq('status', filters.status.toLowerCase());
    }
    if (filters.courtId && filters.courtId !== 'All') {
      q = q.eq('court', Number(filters.courtId));
    }
    if (filters.round && filters.round !== 'All') {
      q = q.eq('round', Number(filters.round));
    }
    return q;
  };

  // First try FK relationship join matching user's Supabase schema
  const joinQuery = applyFilters(
    client.from('matches').select(`
      *,
      team_a:teams!matches_team_a_id_fkey(*),
      team_b:teams!matches_team_b_id_fkey(*),
      winner:teams!matches_winner_team_id_fkey(*)
    `)
  );

  const joinRes = await joinQuery;

  if (!joinRes.error) {
    return (joinRes.data || []).map(normalizeMatch).filter(Boolean);
  }

  // Fallback: fetch matches and teams separately (handles custom FK names or uppercase status values)
  let baseQuery = client
    .from('matches')
    .select('*')
    .order('round', { ascending: true })
    .order('court', { ascending: true });

  if (filters.courtId && filters.courtId !== 'All') {
    baseQuery = baseQuery.eq('court', Number(filters.courtId));
  }
  if (filters.round && filters.round !== 'All') {
    baseQuery = baseQuery.eq('round', Number(filters.round));
  }

  const [matchesRes, teamsRes] = await Promise.all([
    baseQuery,
    client.from('teams').select('*').order('team_number', { ascending: true }),
  ]);

  if (matchesRes.error) throw matchesRes.error;
  if (teamsRes.error) throw teamsRes.error;

  const teamMap = new Map(
    (teamsRes.data || []).map((t) => [String(t.id ?? t.team_id), t])
  );

  let normalized = (matchesRes.data || [])
    .map((m) =>
      normalizeMatch({
        ...m,
        team_a: teamMap.get(String(m.team_a_id)) || null,
        team_b: teamMap.get(String(m.team_b_id)) || null,
        winner: m.winner_team_id
          ? teamMap.get(String(m.winner_team_id)) || null
          : null,
      })
    )
    .filter(Boolean);

  if (filters.status && filters.status !== 'All') {
    normalized = normalized.filter((m) => m.status === filters.status);
  }

  return normalized;
}
