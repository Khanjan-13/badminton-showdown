export function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatFullDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatPlayers(team) {
  if (!team) return 'TBD';
  if (typeof team === 'string') return team;
  const p1 = team.player1 ?? team.player_1;
  const p2 = team.player2 ?? team.player_2;
  if (p1 || p2) {
    return [p1, p2].filter(Boolean).join(' & ');
  }
  if (team.players) return String(team.players);
  return '—';
}
