import { client } from './client';
import type { User } from '@/types';

export async function register(input: { name: string; email: string; password: string; currency?: string }) {
  return (await client.post<{ user: User; accessToken: string; refreshToken: string }>('/auth/register', input)).data;
}
export async function login(input: { email: string; password: string }) {
  return (await client.post<{ user: User; accessToken: string; refreshToken: string }>('/auth/login', input)).data;
}
export async function forgotPassword(email: string) {
  return (await client.post<{ message: string }>('/auth/forgot-password', { email })).data;
}
