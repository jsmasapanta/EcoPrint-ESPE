import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken, setOnUnauthorized, User } from './api';
import { storage } from './storage';

export interface RegisterData {
  name: string;
  email: string;
  cedula: string;
  phone: string;
  altEmail?: string;
  career: string;
  level: number;
  password: string;
  acceptTerms: boolean;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<{ email: string; message: string }>;
  verify: (email: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User) => void;
  setPoints: (points: number) => void;
}

const AuthContext = createContext<AuthState | null>(null);
const TOKEN_KEY = 'ecoprint_token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    setAuthToken(null);
    await storage.remove(TOKEN_KEY);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    setUser(await api<User>('/auth/me'));
  }, []);

  // Al abrir la app recupera la sesión; si el servidor la rechaza, cierra sesión
  useEffect(() => {
    setOnUnauthorized(() => logout());
    (async () => {
      const token = await storage.get(TOKEN_KEY);
      if (token) {
        setAuthToken(token);
        try {
          await refresh();
        } catch {
          await logout();
        }
      }
      setLoading(false);
    })();
    return () => setOnUnauthorized(null);
  }, [refresh, logout]);

  const saveSession = async (s: { token: string; user: User }) => {
    setAuthToken(s.token);
    await storage.set(TOKEN_KEY, s.token);
    setUser(s.user);
  };

  const value: AuthState = {
    user,
    loading,
    login: async (email, password) => saveSession(await api('/auth/login', { body: { email, password } })),
    register: (data) => api('/auth/register', { body: data }),
    verify: async (email, code) => saveSession(await api('/auth/verify', { body: { email, code } })),
    logout,
    refresh,
    setUser,
    setPoints: (points) => setUser((u) => (u ? { ...u, points } : u)),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
