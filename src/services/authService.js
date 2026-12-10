import { AUTH_STORAGE_KEY, callApi } from './api';
import { MOCK_AUTH_USERS } from '../data/mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

function delay(ms = 350) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.token || !session?.user) return null;
    return session;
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
      user: {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
        courtId: matched.courtId,
      },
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
    user: data.user,
  };
  persistSession(session);
  return session;
}

export function logout() {
  clearSession();
}
