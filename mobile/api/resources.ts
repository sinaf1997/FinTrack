import { client } from './client';
import type { Category, Transaction, User, Budget, SavingsGoal } from '@/types';

export const getMe = async () => (await client.get<User>('/users/me')).data;
export const updateMe = async (input: { name?: string; currency?: string }) => (await client.patch<User>('/users/me', input)).data;
export const changePassword = async (input: { currentPassword: string; newPassword: string }) =>
  (await client.patch<{ message: string }>('/users/me/password', input)).data;
export const listCategories = async (type?: 'income' | 'expense') =>
  (await client.get<Category[]>('/categories', { params: type ? { type } : undefined })).data;

export interface PaginatedTransactions {
  items: Transaction[];
  page: number;
  limit: number;
  total: number;
  totals: { income: number; expense: number };
}
export interface TransactionFilters {
  type?: 'income' | 'expense';
  categoryId?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}
export const listTransactions = async (filters: TransactionFilters = {}) =>
  (await client.get<PaginatedTransactions>('/transactions', { params: filters })).data;
export const createTransaction = async (payload: Partial<Transaction> & { type: 'income' | 'expense'; amount: number }) =>
  (await client.post<Transaction>('/transactions', payload)).data;
export const updateTransaction = async (id: string, payload: Partial<Transaction>) =>
  (await client.patch<Transaction>(`/transactions/${id}`, payload)).data;
export const deleteTransaction = async (id: string) => client.delete(`/transactions/${id}`);

export interface AnalyticsOverview {
  month: string;
  totals: { income: number; expenses: number; balance: number };
  todaySpending: number;
  savings: { total: number; goalsCount: number };
  cashFlow: Array<{ date: string; day: number; income: number; expenses: number }>;
  spendingByCategory: Array<{ categoryId: string | null; name: string; total: number; percent: number }>;
}
export const getOverview = async (month: string) =>
  (await client.get<AnalyticsOverview>('/analytics/overview', {
    params: { month, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
  })).data;

export interface BudgetsResponse {
  month: string;
  items: Budget[];
  totals: { budgeted: number; spent: number; remaining: number };
}
export const getBudgets = async (month: string) =>
  (await client.get<BudgetsResponse>('/budgets', {
    params: { month, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
  })).data;
export const createBudget = async (input: { categoryId: string; month: string; amount: number }) =>
  (await client.post<{ id: string }>('/budgets', input)).data;
export const updateBudget = async (id: string, amount: number) =>
  (await client.patch<{ id: string }>(`/budgets/${id}`, { amount })).data;
export const deleteBudget = async (id: string) => client.delete(`/budgets/${id}`);
export const copyBudgets = async (fromMonth: string, toMonth: string) =>
  (await client.post<{ created: number }>('/budgets/copy', { fromMonth, toMonth })).data;
