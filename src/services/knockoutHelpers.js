export function canManageKnockoutDraws(user) {
  if (!user) return false;
  const role = String(user.role || '').trim().toLowerCase();
  if (role === 'admin') return true;
  if (role !== 'referee') return false;

  const email = String(user.email || '').toLowerCase();
  const name = String(user.name || '').toLowerCase();
  if (email.includes('khanjan') || name.includes('khanjan')) return true;
  return Number(user.courtId) === 1;
}
