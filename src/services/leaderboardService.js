import { supabase } from '../lib/supabaseClient';
import { INITIAL_MATCHES, INITIAL_TEAMS } from '../data/mockData';
import { computeStandingsFromData } from './normalizers';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const MOCK_STORE_KEY = 'shuttleos_mock_db_v1';

export async function getLeaderboard(client = supabase) {
  if (USE_MOCK) {
    try {
      const raw = sessionStorage.getItem(MOCK_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.teams && parsed?.matches) {
          return computeStandingsFromData(parsed.teams, parsed.matches).leaderboard;
        }
      }
    } catch {
      // Fallback
    }
    return computeStandingsFromData(INITIAL_TEAMS, INITIAL_MATCHES).leaderboard;
  }

  const [teamsRes, matchesRes] = await Promise.all([
    client.from('teams').select('*').order('team_number'),
    client.from('matches').select('*'),
  ]);

  if (teamsRes.error) throw teamsRes.error;
  if (matchesRes.error) throw matchesRes.error;

  const { leaderboard } = computeStandingsFromData(
    teamsRes.data || [],
    matchesRes.data || []
  );

  return leaderboard;
}
