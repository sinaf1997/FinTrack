export interface ReportCategory {
  categoryId: string | null
  name: string
  total: number
  percent: number
}

export interface DailyReport {
  date: string
  timezone: string
  totals: { income: number; expenses: number; net: number }
  transactionCount: number
  highestSpendingHour: { hour: number; total: number } | null
  highestSpendingCategory: { name: string; total: number } | null
  mostExpensiveTransaction: { id: string; description: string; categoryName: string; amount: number; occurredAt: string } | null
  hourly: Array<{ hour: number; expenses: number }>
  incomeExpenseByHour: Array<{ hour: number; income: number; expenses: number }>
  incomeExpenseByPeriod: Array<{
    key: 'morning' | 'afternoon' | 'evening' | 'night'
    label: string
    income: number
    expenses: number
  }>
  periods: { morning: number; afternoon: number; evening: number; night: number }
  categories: ReportCategory[]
}

export interface WeeklyReport {
  start: string
  end: string
  timezone: string
  totals: { income: number; expenses: number; net: number }
  transactionCount: number
  highestSpendingCategory: { name: string; total: number } | null
  previousWeek: { income: number; expenses: number; net: number }
  change: { income: number | null; expenses: number | null }
  daily: Array<{ date: string; income: number; expenses: number }>
  mostExpensiveDay: { date: string; total: number } | null
  categories: ReportCategory[]
}

export interface MonthlyReport {
  month: string
  timezone: string
  totals: { income: number; expenses: number; balance: number }
  transactionCount: number
  highestSpendingCategory: { name: string; total: number } | null
  previousMonth: { income: number; expenses: number; balance: number }
  change: { income: number | null; expenses: number | null }
  budgetPerformance: {
    budgeted: number
    spent: number
    remaining: number
    items: Array<{ categoryName: string; amount: number; spent: number; percent: number; status: 'ok' | 'warning' | 'exceeded' }>
  }
  savings: { contributed: number; totalSaved: number }
  daily: Array<{
    date: string
    day: number
    income: number
    expenses: number
    transactionCount: number
  }>
  weeks: Array<{ week: number; start: string; end: string; income: number; expenses: number }>
  history: Array<{ month: string; income: number; expenses: number }>
  categories: ReportCategory[]
}
