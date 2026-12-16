import type {
  PaginatedTransactions,
  Transaction,
  TransactionFilters,
  TransactionPayload,
} from '../types/transaction'
import client from './client'

export const listTransactions = async (filters: TransactionFilters = {}) => {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''),
  )
  return (await client.get<PaginatedTransactions>('/transactions', { params })).data
}

export const createTransaction = async (payload: TransactionPayload) =>
  (await client.post<Transaction>('/transactions', payload)).data

export const updateTransaction = async (id: string, payload: Partial<TransactionPayload>) =>
  (await client.patch<Transaction>(`/transactions/${id}`, payload)).data

export const removeTransaction = async (id: string) => {
  await client.delete(`/transactions/${id}`)
}