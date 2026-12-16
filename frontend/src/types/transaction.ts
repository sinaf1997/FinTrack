export type TransactionType = 'income' | 'expense'

export const PAYMENT_METHODS = ['Cash', 'Mobile Money', 'Bank Transfer', 'Card', 'Other'] as const

export interface Category {
  id: string
  name: string
  type: TransactionType
  isDefault: boolean
}

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  categoryId: string | null
  categoryName: string | null
  source: string | null
  description: string | null
  paymentMethod: string | null
  account: string | null
  notes: string | null
  occurredAt: string
  createdAt: string | null
}

export interface TransactionPayload {
  type: TransactionType
  amount: number
  categoryId?: string | null
  source?: string | null
  description?: string | null
  paymentMethod?: string | null
  account?: string | null
  notes?: string | null
  occurredAt?: string
}

export interface TransactionFilters {
  type?: TransactionType
  categoryId?: string
  from?: string
  to?: string
  search?: string
  page?: number
  limit?: number
}

export interface PaginatedTransactions {
  items: Transaction[]
  page: number
  limit: number
  total: number
  totals: { income: number; expense: number }
}

export interface LayoutContext {
  refreshKey: number
  openQuickAdd: () => void
}