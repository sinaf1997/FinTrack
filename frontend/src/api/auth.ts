import axios from 'axios';
import client from './client';
import type { User } from '../types/user';

export type AuthResponse = {
  user: User;
  accessToken: string;
  refreshToken: string;
};

export type UserUpdate = {
  name?: string;
  currency?: string;
};

export const register = async (input: {
  name: string;
  email: string;
  password: string;
  currency?: string;
}): Promise<AuthResponse> => (await client.post('/auth/register', input)).data;

export const login = async (input: {
  email: string;
  password: string;
}): Promise<AuthResponse> => (await client.post('/auth/login', input)).data;

export const forgotPassword = async (email: string): Promise<{ message: string }> =>
  (await client.post('/auth/forgot-password', { email })).data;

export const resetPassword = async (
  token: string,
  password: string,
): Promise<{ message: string }> =>
  (await client.post('/auth/reset-password', { token, password })).data;

export const getMe = async (): Promise<User> => (await client.get('/users/me')).data;

export const updateMe = async (input: UserUpdate): Promise<User> =>
  (await client.patch('/users/me', input)).data;

export const changePassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<{ message: string }> =>
  (await client.patch('/users/me/password', { currentPassword, newPassword })).data;

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
};
