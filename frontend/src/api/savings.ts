import client from './client'
import type {
  SavingsGoal,
  SavingsGoalDetail,
  SavingsGoalInput,
  SavingsResponse,
  ContributionStorageMethod,
} from '../types/savings'

export const getSavings = async () => (await client.get<SavingsResponse>('/savings')).data

export const getSavingsGoal = async (id: string) =>
  (await client.get<SavingsGoalDetail>(`/savings/${id}`)).data

export const createSavingsGoal = async (input: SavingsGoalInput) =>
  (await client.post<SavingsGoal>('/savings', input)).data

export const updateSavingsGoal = async (id: string, input: SavingsGoalInput) =>
  (await client.patch<SavingsGoal>(`/savings/${id}`, input)).data

export const deleteSavingsGoal = async (id: string) => {
  await client.delete(`/savings/${id}`)
}

export const createContribution = async (
  id: string,
  input: {
    amount: number
    contributedAt: string
    storageMethod: ContributionStorageMethod
    bankName?: string
    personName?: string
    storageDescription?: string
    note?: string
  },
) => (await client.post<SavingsGoalDetail>(`/savings/${id}/contributions`, input)).data

export const deleteContribution = async (goalId: string, contributionId: string) => {
  await client.delete(`/savings/${goalId}/contributions/${contributionId}`)
}
