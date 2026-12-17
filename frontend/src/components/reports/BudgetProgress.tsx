import { Link } from 'react-router-dom'
import type { MonthlyReport } from '../../types/reports'
import CategoryIcon from '../CategoryIcon'
import { formatAmount } from '../../utils/format'

interface BudgetProgressProps {
  data: MonthlyReport['budgetPerformance']
  currency: string
}

export default function BudgetProgress({ data, currency }: BudgetProgressProps) {
  const counts = data.items.reduce(
    (status, item) => ({ ...status, [item.status]: status[item.status] + 1 }),
    { ok: 0, warning: 0, exceeded: 0 },
  )
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Budget progress</h2>
          <p className="mt-1 text-xs text-muted-foreground">How you&apos;re doing against your monthly budgets.</p>
        </div>
        <Link to="/budgets" className="text-sm font-semibold text-primary hover:text-primary-hover">Manage budgets →</Link>
      </header>

      {data.items.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center text-center">
          <p className="text-sm text-muted-foreground">No budgets for this month yet.</p>
          <Link to="/budgets" className="mt-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-primary hover:bg-emerald-100">
            Create a budget
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-4 text-xs text-muted-foreground">
            {counts.ok} on track · {counts.warning} near limit · {counts.exceeded} over budget
          </p>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            {data.items.map((budget) => {
              const statusColor =
                budget.status === 'exceeded'
                  ? 'bg-red-500'
                  : budget.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              return (
                <div key={budget.categoryName} className="rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <CategoryIcon name={budget.categoryName} type="expense" size={32} />
                      <span className="truncate text-sm font-semibold text-foreground">{budget.categoryName}</span>
                    </div>
                    <span className={`text-sm font-semibold ${budget.status === 'exceeded' ? 'text-red-600' : 'text-foreground'}`}>
                      {budget.percent}%
                    </span>
                  </div>
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-label={`${budget.categoryName} budget progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(budget.percent, 100)}
                  >
                    <div className={`h-full rounded-full ${statusColor}`} style={{ width: `${Math.min(budget.percent, 100)}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">
                      {formatAmount(budget.spent, currency, { fixedDecimals: true })} / {formatAmount(budget.amount, currency, { fixedDecimals: true })}
                    </span>
                    {budget.status === 'exceeded' ? (
                      <span className="font-medium text-red-600">Over budget</span>
                    ) : (
                      <span className="text-muted-foreground">{formatAmount(Math.max(budget.amount - budget.spent, 0), currency, { fixedDecimals: true })} left</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </article>
  )
}
