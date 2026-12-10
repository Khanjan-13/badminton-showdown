import { useCallback, useMemo, useState } from 'react';
import * as authService from '../services/authService';
import { AuthContext } from './authContextStore';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => authService.getStoredSession());

  const login = useCallback(async (email, password) => {
    const newSession = await authService.login(email, password);
    setSession(newSession);
    return newSession;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      login,
      logout,
    }),
    [session, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
