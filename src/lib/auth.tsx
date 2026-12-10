import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type Profile, type SessionUser } from './api';

interface AuthState {
  user: SessionUser | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setProfile: (p: Profile) => void;
}

const Ctx = createContext<AuthState>({ user: null, profile: null, loading: true, refresh: async () => {}, setProfile: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const u = await api.currentUser();
      setUser(u);
      setProfile(u ? await api.myProfile() : null);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    return api.onAuthChange(() => {
      refresh();
    });
  }, [refresh]);

  return <Ctx.Provider value={{ user, profile, loading, refresh, setProfile }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
