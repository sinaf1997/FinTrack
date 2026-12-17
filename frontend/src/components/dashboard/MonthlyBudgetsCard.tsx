import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Budget } from '../../types/budget'
import CategoryIcon from '../CategoryIcon'

const formatBudgetAmount = (value: number, currency: string) =>
  `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value)} ${currency}`

interface MonthlyBudgetsCardProps {
  budgets: Budget[]
  currency: string
  loading: boolean
}

export default function MonthlyBudgetsCard({
  budgets,
  currency,
  loading,
}: MonthlyBudgetsCardProps) {
  return (
    <article className="flex h-full min-h-[420px] flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Monthly budgets</h2>
          <p className="mt-1 text-xs text-muted-foreground">Stay on track, without the guesswork.</p>
        </div>
        <Link
          to="/budgets"
          aria-label="View budgets"
          className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted hover:text-primary"
        >
          <ArrowUpRight size={16} />
        </Link>
      </header>

      <div className="mt-5 flex-1">
        {loading ? (
          <div className="space-y-6" aria-label="Loading budgets">
            {[0, 1, 2].map((item) => (
              <div key={item} className="animate-pulse space-y-3">
                <div className="h-4 w-2/3 rounded bg-slate-100" />
                <div className="h-2 rounded-full bg-slate-100" />
                <div className="h-3 w-full rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : budgets.length === 0 ? (
          <div className="flex h-full min-h-56 flex-col items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">No budgets for this month yet.</p>
            <Link
              to="/budgets"
              className="mt-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-primary hover:bg-emerald-100"
            >
              Create a budget
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {budgets.slice(0, 3).map((budget) => {
              const statusColor =
                budget.status === 'exceeded'
                  ? 'bg-red-500'
                  : budget.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              return (
                <div key={budget.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <CategoryIcon name={budget.categoryName} type="expense" size={24} showBackground={false} />
                      <span className="truncate text-sm font-medium text-foreground">{budget.categoryName}</span>
                    </div>
                    <span className={`text-xs font-semibold ${budget.status === 'exceeded' ? 'text-red-600' : 'text-muted-foreground'}`}>
                      {budget.percent}%
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-label={`${budget.categoryName} budget progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(budget.percent, 100)}
                  >
                    <div className={`h-full rounded-full ${statusColor}`} style={{ width: `${Math.min(budget.percent, 100)}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground">
                      {formatBudgetAmount(budget.spent, currency)} / {formatBudgetAmount(budget.amount, currency)}
                    </span>
                    {budget.status === 'exceeded' ? (
                      <span className="font-medium text-red-600">Over budget</span>
                    ) : (
                      <span className="text-muted-foreground">{formatBudgetAmount(Math.max(budget.remaining, 0), currency)} left</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <footer className="mt-5 border-t border-border pt-3 text-center">
        <Link to="/budgets" className="text-sm font-semibold text-primary hover:text-primary-hover">
          Manage budgets →
        </Link>
      </footer>
    </article>
  )
}
