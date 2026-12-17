export interface ReportCategory {
  categoryId: string | null
  name: string
  total: number
  percent: number
}

export interface DailyReport {
  date: string
  totals: { income: number; expenses: number; net: number }
  transactionCount: number
  highestSpendingHour: { hour: number; total: number } | null
  highestSpendingCategory: { name: string; total: number } | null
  mostExpensiveTransaction: { id: string; description: string; categoryName: string; amount: number; occurredAt: string } | null
  hourly: Array<{ hour: number; expenses: number }>
  periods: { morning: number; afternoon: number; evening: number; night: number }
  categories: ReportCategory[]
}

export interface WeeklyReport {
  start: string
  end: string
  totals: { income: number; expenses: number; net: number }
  previousWeek: { income: number; expenses: number; net: number }
  change: { income: number | null; expenses: number | null }
  daily: Array<{ date: string; income: number; expenses: number }>
  mostExpensiveDay: { date: string; total: number } | null
  categories: ReportCategory[]
}

export interface MonthlyReport {
  month: string
  totals: { income: number; expenses: number; balance: number }
  previousMonth: { income: number; expenses: number; balance: number }
  change: { income: number | null; expenses: number | null }
  budgetPerformance: {
    budgeted: number
    spent: number
    remaining: number
    items: Array<{ categoryName: string; amount: number; spent: number; percent: number; status: 'ok' | 'warning' | 'exceeded' }>
  }
  savings: { contributed: number; totalSaved: number }
  daily: Array<{ day: number; income: number; expenses: number }>
  history: Array<{ month: string; income: number; expenses: number }>
  categories: ReportCategory[]
}
