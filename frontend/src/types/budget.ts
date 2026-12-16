export type BudgetStatus = 'ok' | 'warning' | 'exceeded'

export interface Budget {
  id: string
  categoryId: string
  categoryName: string
  amount: number
  spent: number
  remaining: number
  percent: number
  status: BudgetStatus
}

export interface BudgetsResponse {
  month: string
  items: Budget[]
  totals: { budgeted: number; spent: number; remaining: number }
}

export interface BudgetInput {
  categoryId: string
  month: string
  amount: number
}
