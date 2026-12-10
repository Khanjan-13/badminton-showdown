import { AUTH_STORAGE_KEY, callApi } from './api';
import { MOCK_AUTH_USERS } from '../data/mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

function delay(ms = 350) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseCourtId(rawCourt) {
  if (rawCourt === null || rawCourt === undefined || rawCourt === '') return null;
  if (typeof rawCourt === 'number') return Number.isFinite(rawCourt) ? rawCourt : null;
  const match = String(rawCourt).match(/\d+/);
  return match ? Number(match[0]) : null;
}

export function normalizeUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const role = String(rawUser.role || '').trim().toLowerCase();
  const courtId = parseCourtId(
    rawUser.courtId ??
      rawUser.court_id ??
      rawUser.assigned_court ??
      rawUser.assignedCourt ??
      rawUser.court
  );

  return {
    ...rawUser,
    id: rawUser.id ?? rawUser.user_id ?? '',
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

  const data = await callApi(
    'login',
    {
      email: normalizedEmail,
      password: normalizedPassword,
    },
    { skipAuth: true }
  );

  if (!data?.token || !data?.user) {
    throw new Error('Invalid authentication response from server.');
  }

  const session = {
    token: data.token,
    user: normalizeUser(data.user),
  };
  persistSession(session);
  return session;
}

export function logout() {
  clearSession();
}
