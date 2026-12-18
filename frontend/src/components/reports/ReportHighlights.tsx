import { CalendarDays, Clock3, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { DailyReport, MonthlyReport, WeeklyReport } from '../../types/reports'
import { formatAmount, formatDateLabel } from '../../utils/format'

type ReportData = DailyReport | WeeklyReport | MonthlyReport

interface ReportHighlightsProps {
  period: 'daily' | 'weekly' | 'monthly'
  data: ReportData
  currency: string
}

const hourRange = (hour: number) => {
  const start = new Date(Date.UTC(2020, 0, 1, hour))
  const end = new Date(Date.UTC(2020, 0, 1, hour + 1))
  const format = (date: Date) => date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  })
  return `${format(start)} - ${format(end)}`
}

function ComparisonLine({
  change,
  current,
  previous,
  label,
  kind,
  currency,
}: {
  change: number | null
  current: number
  previous: number
  label: string
  kind: 'spending' | 'income'
  currency: string
}) {
  if (change === null) {
    return <p className="mt-1 text-[11px] text-muted-foreground">No {kind} last {label}</p>
  }
  const increased = change > 0
  const color =
    change === 0
      ? 'text-muted-foreground'
      : (kind === 'income' ? increased : !increased)
        ? 'text-emerald-700'
        : 'text-red-600'
  const direction = change > 0 ? '▲' : change < 0 ? '▼' : '•'
  const comparison =
    change === 0
      ? `No change from last ${label}`
      : `${direction} ${Math.abs(change)}% ${increased ? 'more' : 'less'} than last ${label}`
  return (
    <p className={`mt-1 text-[11px] ${color}`}>
      {formatAmount(previous, currency)} last {label} · {comparison}
      <span className="sr-only"> Current total: {formatAmount(current, currency)}</span>
    </p>
  )
}

export default function ReportHighlights({ period, data, currency }: ReportHighlightsProps) {
  let tiles: Array<{ icon: typeof Clock3; label: string; value: string; subline: React.ReactNode }>

  if (period === 'daily') {
    const daily = data as DailyReport
    tiles = [
      {
        icon: Clock3,
        label: 'Highest-spending hour',
        value: daily.highestSpendingHour ? hourRange(daily.highestSpendingHour.hour) : 'No spending',
        subline: daily.highestSpendingHour
          ? <span className="text-muted-foreground">{formatAmount(daily.highestSpendingHour.total, currency)}</span>
          : <span className="text-muted-foreground">No spending in this period.</span>,
      },
      {
        icon: CalendarDays,
        label: 'Most expensive category',
        value: daily.highestSpendingCategory?.name ?? 'No category',
        subline: daily.highestSpendingCategory
          ? <span className="text-muted-foreground">{formatAmount(daily.highestSpendingCategory.total, currency)}</span>
          : <span className="text-muted-foreground">No spending in this period.</span>,
      },
      {
        icon: TrendingUp,
        label: 'Most expensive transaction',
        value: daily.mostExpensiveTransaction?.description ?? 'No transaction',
        subline: daily.mostExpensiveTransaction
          ? <span className="text-muted-foreground">{formatAmount(daily.mostExpensiveTransaction.amount, currency)}</span>
          : <span className="text-muted-foreground">No spending in this period.</span>,
      },
    ]
  } else if (period === 'weekly') {
    const weekly = data as WeeklyReport
    tiles = [
      {
        icon: CalendarDays,
        label: 'Most expensive day',
        value: weekly.mostExpensiveDay ? formatDateLabel(weekly.mostExpensiveDay.date, 'long') : 'No spending',
        subline: weekly.mostExpensiveDay
          ? <span className="text-muted-foreground">{formatAmount(weekly.mostExpensiveDay.total, currency)}</span>
          : <span className="text-muted-foreground">No spending in this period.</span>,
      },
      {
        icon: TrendingUp,
        label: 'Spending vs previous week',
        value: formatAmount(weekly.previousWeek.expenses, currency),
        subline: <ComparisonLine change={weekly.change.expenses} current={weekly.totals.expenses} previous={weekly.previousWeek.expenses} label="week" kind="spending" currency={currency} />,
      },
      {
        icon: Clock3,
        label: 'Income vs previous week',
        value: formatAmount(weekly.previousWeek.income, currency),
        subline: <ComparisonLine change={weekly.change.income} current={weekly.totals.income} previous={weekly.previousWeek.income} label="week" kind="income" currency={currency} />,
      },
    ]
  } else {
    const monthly = data as MonthlyReport
    const counts = monthly.budgetPerformance.items.reduce(
      (status, item) => ({ ...status, [item.status]: status[item.status] + 1 }),
      { ok: 0, warning: 0, exceeded: 0 },
    )
    const noBudgets = monthly.budgetPerformance.items.length === 0
    const highestSpendingDay = monthly.daily.reduce<
      (typeof monthly.daily)[number] | null
    >((best, day) => day.expenses > (best?.expenses ?? 0) ? day : best, null)
    tiles = [
      {
        icon: CalendarDays,
        label: 'Highest spending day',
        value: highestSpendingDay
          ? formatDateLabel(highestSpendingDay.date, 'long')
          : 'No spending',
        subline: highestSpendingDay
          ? <span className="text-muted-foreground">{formatAmount(highestSpendingDay.expenses, currency)}</span>
          : <span className="text-muted-foreground">No spending in this period.</span>,
      },
      {
        icon: CalendarDays,
        label: 'Budget performance',
        value: noBudgets
          ? 'No budgets set'
          : `${counts.ok} on track · ${counts.warning} near limit · ${counts.exceeded} over budget`,
        subline: noBudgets
          ? <Link to="/budgets" className="mt-1 inline-block text-[11px] font-semibold text-primary">Create a budget →</Link>
          : <span className="text-muted-foreground">Monthly budget status</span>,
      },
      {
        icon: TrendingUp,
        label: 'Spending vs previous month',
        value: formatAmount(monthly.previousMonth.expenses, currency),
        subline: <ComparisonLine change={monthly.change.expenses} current={monthly.totals.expenses} previous={monthly.previousMonth.expenses} label="month" kind="spending" currency={currency} />,
      },
      {
        icon: Clock3,
        label: 'Income vs previous month',
        value: formatAmount(monthly.previousMonth.income, currency),
        subline: <ComparisonLine change={monthly.change.income} current={monthly.totals.income} previous={monthly.previousMonth.income} label="month" kind="income" currency={currency} />,
      },
    ]
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-semibold text-foreground">The details that matter</h2>
      <p className="mt-1 text-xs text-muted-foreground">A closer look at your spending habits.</p>
      <div className="mt-5 space-y-3">
        {tiles.map(({ icon: Icon, label, value, subline }) => (
          <div key={label} className="flex items-start gap-3 rounded-xl bg-background p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-primary">
              <Icon size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] text-muted-foreground">{label}</p>
              <p className="mt-1 break-words text-sm font-semibold text-foreground">{value}</p>
              {subline}
            </div>
          </div>
        ))}
      </div>
    </article>
  )
}
