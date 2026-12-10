import { supabase } from '../lib/supabaseClient';
import { MOCK_AUTH_USERS } from '../data/mockData';

export const AUTH_STORAGE_KEY = 'shuttleos_auth_session';
const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

function delay(ms = 350) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseCourtId(rawCourt) {
  if (rawCourt === null || rawCourt === undefined || rawCourt === '') return null;
  if (typeof rawCourt === 'number') return Number.isFinite(rawCourt) ? rawCourt : null;
  const match = String(rawCourt).trim().match(/^(?:court\s*)?(\d{1,2})$/i);
  return match ? Number(match[1]) : null;
}

export function normalizeUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const role = String(rawUser.role || '').trim().toLowerCase();
  const courtId = parseCourtId(
    rawUser.courtId ??
      rawUser.assigned_court ??
      rawUser.assignedCourt ??
      rawUser.court ??
      rawUser.court_id
  );

  return {
    ...rawUser,
    id: rawUser.id ?? rawUser.user_id ?? '',
    name:
      rawUser.name ??
      rawUser.display_name ??
      rawUser.full_name ??
      rawUser.email ??
      'Official',
    role,
    courtId,
  };
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.token || !session?.user) return null;
    return {
      token: session.token,
      user: normalizeUser(session.user),
    };
  } catch {
    return null;
  }
}

export function persistSession(session) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function resolveSupabaseUserProfile(authUser) {
  if (!authUser) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .single();

  if (profileError) {
    throw profileError;
  }

  const isActive = profile.is_active ?? profile.active ?? true;
  if (!isActive) {
    throw new Error('Your account is inactive.');
  }

  return normalizeUser({
    ...profile,
    id: authUser.id,
    email: profile.email || authUser.email,
  });
}

export async function getCurrentUser() {
  if (USE_MOCK) {
    return getStoredSession()?.user ?? null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return resolveSupabaseUserProfile(user);
}

export async function login(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedPassword = String(password || '');

  if (!normalizedEmail || !normalizedPassword) {
    throw new Error('Please enter both your email and password.');
  }

  if (USE_MOCK) {
    await delay(420);
    const matched = MOCK_AUTH_USERS.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.password === normalizedPassword
    );

    if (!matched) {
      throw new Error('Invalid email or password. Please verify your credentials.');
    }

    const session = {
      token: `mock-jwt-${matched.id}-${Date.now()}`,
      user: normalizeUser({
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
        courtId: matched.courtId,
      }),
    };
    persistSession(session);
    return session;
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: normalizedPassword,
  });

  if (error) throw error;

  let normalizedUser;
  try {
    normalizedUser = await resolveSupabaseUserProfile(data.user);
  } catch (profileError) {
    await supabase.auth.signOut().catch(() => {});
    throw profileError;
  }

  const session = {
    token: data.session?.access_token || 'supabase-session',
    user: normalizedUser,
  };
  persistSession(session);
  return session;
}

export async function logout() {
  clearSession();
  if (!USE_MOCK) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }
}
