export interface CashFlowDay {
  date: string
  day: number
  income: number
  expenses: number
}

export interface SpendingCategory {
  categoryId: string | null
  name: string
  total: number
  percent: number
}

export interface AnalyticsOverview {
  month: string
  totals: {
    income: number
    expenses: number
    balance: number
  }
  todaySpending: number
  savings: {
    total: number
    goalsCount: number
  }
  cashFlow: CashFlowDay[]
  spendingByCategory: SpendingCategory[]
}
