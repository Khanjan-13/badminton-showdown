import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import * as authService from '../services/authService';
import { AuthContext } from './authContextStore';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => authService.getStoredSession());

  useEffect(() => {
    if (USE_MOCK) return undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, sbSession) => {
      if (event === 'SIGNED_OUT' || !sbSession) {
        authService.clearSession();
        setSession(null);
        return;
      }

      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
        const current = authService.getStoredSession();
        if (current && current.user?.id === sbSession.user?.id) {
          const updated = {
            token: sbSession.access_token,
            user: current.user,
          };
          authService.persistSession(updated);
          setSession(updated);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const newSession = await authService.login(email, password);
    setSession(newSession);
    return newSession;
  }, []);

  const logout = useCallback(() => {
    void authService.logout().catch(() => {});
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
