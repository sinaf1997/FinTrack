export interface ImportRow {
  rowIndex: number
  occurredAt: string
  type: 'income' | 'expense'
  amount: number
  description?: string
  paymentMethod?: string
  account?: string
  categoryId?: string
  include?: boolean
}

export interface ImportPreviewRow {
  rowIndex: number
  status: 'duplicate' | 'possible_duplicate' | 'new'
  suggestedCategoryId: string | null
}
