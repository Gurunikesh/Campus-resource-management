import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { campusService } from '../services/campusService';
import type { CampusState, Profile } from '../types/campus';

interface AuthContextValue {
  user: Profile | null;
  campus: CampusState | null;
  loading: boolean;
  refreshCampus: () => Promise<void>;
  login: (mode: 'STUDENT' | 'STAFF', identifier: string, password: string) => Promise<Profile>;
  signup: (params: Parameters<typeof campusService.signup>[0]) => Promise<Profile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [campus, setCampus] = useState<CampusState | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshCampus = useCallback(async () => {
    const state = await campusService.fetchCampusState();
    setCampus(state);
    setUser((prev) => {
      if (!prev) return null;
      return state.profiles.find((p) => p.id === prev.id) ?? prev;
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [profile, state] = await Promise.all([
          campusService.restoreSession(),
          campusService.fetchCampusState(),
        ]);
        if (!mounted) return;
        setCampus(state);
        if (profile) setUser(profile);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (mode: 'STUDENT' | 'STAFF', identifier: string, password: string) => {
    const profile = await campusService.login({ mode, identifier, password });
    setUser(profile);
    await refreshCampus();
    return profile;
  };

  const signup = async (params: Parameters<typeof campusService.signup>[0]) => {
    const profile = await campusService.signup(params);
    setUser(profile);
    await refreshCampus();
    return profile;
  };

  const logout = async () => {
    await campusService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        campus,
        loading,
        refreshCampus,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
