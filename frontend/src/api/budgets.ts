import client from './client'
import type { BudgetInput, BudgetsResponse } from '../types/budget'

export const getBudgets = async (month: string): Promise<BudgetsResponse> =>
  (
    await client.get<BudgetsResponse>('/budgets', {
      params: {
        month,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    })
  ).data

export const createBudget = async (input: BudgetInput) =>
  (await client.post<{ id: string }>('/budgets', input)).data

export const updateBudget = async (id: string, amount: number) =>
  (await client.patch<{ id: string }>(`/budgets/${id}`, { amount })).data

export const deleteBudget = async (id: string) => {
  await client.delete(`/budgets/${id}`)
}

export const copyBudgets = async (fromMonth: string, toMonth: string) =>
  (await client.post<{ created: number }>('/budgets/copy', { fromMonth, toMonth })).data
