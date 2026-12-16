import type { Category, TransactionType } from '../types/transaction'
import client from './client'

export const sortCategories = (categories: Category[]): Category[] =>
  [...categories].sort((left, right) => {
    const leftIsOther = left.name.localeCompare('Other', undefined, { sensitivity: 'base' }) === 0
    const rightIsOther = right.name.localeCompare('Other', undefined, { sensitivity: 'base' }) === 0

    if (leftIsOther !== rightIsOther) return leftIsOther ? 1 : -1
    return left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
  })

export const listCategories = async (type?: TransactionType) => {
  const { data } = await client.get<Category[]>('/categories', {
    params: type ? { type } : undefined,
  })
  return sortCategories(data)
}

export const createCategory = async (input: { name: string; type: TransactionType }) =>
  (await client.post<Category>('/categories', input)).data

export const renameCategory = async (id: string, name: string) =>
  (await client.patch<Category>(`/categories/${id}`, { name })).data

export const removeCategory = async (id: string) => {
  await client.delete(`/categories/${id}`)
}