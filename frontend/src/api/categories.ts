import type { Category, TransactionType } from '../types/transaction'
import client from './client'

export const listCategories = async (type?: TransactionType) =>
  (await client.get<Category[]>('/categories', { params: type ? { type } : undefined })).data

export const createCategory = async (input: { name: string; type: TransactionType }) =>
  (await client.post<Category>('/categories', input)).data

export const renameCategory = async (id: string, name: string) =>
  (await client.patch<Category>(`/categories/${id}`, { name })).data

export const removeCategory = async (id: string) => {
  await client.delete(`/categories/${id}`)
}