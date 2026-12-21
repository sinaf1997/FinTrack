import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { ACCESS_KEY, REFRESH_KEY, clearSession, setSessionExpiredListener } from '@/api/client';
import { getMe, updateMe as updateUserApi } from '@/api/resources';
import { login as loginApi, register as registerApi } from '@/api/auth';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (input: { name?: string; currency?: string }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const accessToken = await SecureStore.getItemAsync(ACCESS_KEY);
        if (accessToken) {
          const current = await getMe();
          if (mounted) setUser(current);
        }
      } catch {
        await clearSession();
      } finally {
        if (mounted) setLoading(false);
        await SplashScreen.hideAsync();
      }
    })();
    setSessionExpiredListener(() => setUser(null));
    return () => {
      mounted = false;
      setSessionExpiredListener(null);
    };
  }, []);

  const saveSession = async (response: { user: User; accessToken: string; refreshToken: string }) => {
    await SecureStore.setItemAsync(ACCESS_KEY, response.accessToken);
    await SecureStore.setItemAsync(REFRESH_KEY, response.refreshToken);
    setUser(response.user);
  };

  const login = async (email: string, password: string) => saveSession(await loginApi({ email, password }));
  const register = async (name: string, email: string, password: string) =>
    saveSession(await registerApi({ name, email, password }));
  const logout = async () => {
    await clearSession();
    setUser(null);
  };
  const updateUser = async (input: { name?: string; currency?: string }) => {
    const updated = await updateUserApi(input);
    setUser(updated);
    return updated;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
