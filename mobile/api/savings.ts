import { client } from './client';
import type { SavingsContribution, SavingsGoal } from '@/types';

export interface SavingsResponse {
  goals: SavingsGoal[];
  totals: { saved: number; target: number; goalsCount: number };
}
export interface SavingsGoalDetail extends SavingsGoal {
  contributions: SavingsContribution[];
}
export const getSavings = async () => (await client.get<SavingsResponse>('/savings')).data;
export const getSavingsGoal = async (id: string) => (await client.get<SavingsGoalDetail>(`/savings/${id}`)).data;
export const createSavingsGoal = async (input: { name: string; targetAmount: number; targetDate?: string | null }) =>
  (await client.post<SavingsGoal>('/savings', input)).data;
export const updateSavingsGoal = async (id: string, input: { name: string; targetAmount: number; targetDate?: string | null }) =>
  (await client.patch<SavingsGoal>(`/savings/${id}`, input)).data;
export const deleteSavingsGoal = async (id: string) => client.delete(`/savings/${id}`);
export const createContribution = async (id: string, input: {
  amount: number;
  contributedAt?: string;
  storageMethod: 'cash' | 'bank' | 'person' | 'other';
  bankName?: string;
  personName?: string;
  storageDescription?: string;
  note?: string;
}) => (await client.post<SavingsGoalDetail>(`/savings/${id}/contributions`, input)).data;
export const deleteContribution = async (goalId: string, contributionId: string) =>
  client.delete(`/savings/${goalId}/contributions/${contributionId}`);
