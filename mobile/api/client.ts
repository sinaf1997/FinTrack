import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';

const baseURL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
export const ACCESS_KEY = 'fintrack_access_token';
export const REFRESH_KEY = 'fintrack_refresh_token';

export const client = axios.create({
  baseURL,
  timeout: 15000,
});

if (!baseURL) {
  console.warn('EXPO_PUBLIC_API_URL is missing');
}

let refreshPromise: Promise<string | null> | null = null;
let sessionListener: (() => void) | null = null;

export function setSessionExpiredListener(listener: (() => void) | null): void {
  sessionListener = listener;
}

export async function getStoredAccess(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_KEY);
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
  sessionListener?.();
}

client.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await SecureStore.getItemAsync(ACCESS_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
        if (!refreshToken) return null;
        const response = await axios.post<{ accessToken: string; refreshToken: string }>(
          `${baseURL}/auth/refresh`,
          { refreshToken },
          { timeout: 15000 },
        );
        await SecureStore.setItemAsync(ACCESS_KEY, response.data.accessToken);
        await SecureStore.setItemAsync(REFRESH_KEY, response.data.refreshToken);
        return response.data.accessToken;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; code?: string }>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';
    if (error.response?.status === 401 && original && !original._retry && !url.includes('/auth/')) {
      original._retry = true;
      const accessToken = await refreshAccessToken();
      if (accessToken) {
        original.headers.Authorization = `Bearer ${accessToken}`;
        return client(original);
      }
      await clearSession();
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    if (!error.response) return "Can't reach the server. Check your connection and the API address.";
    return error.response.data?.message ?? 'Something went wrong.';
  }
  return 'Something went wrong.';
}
