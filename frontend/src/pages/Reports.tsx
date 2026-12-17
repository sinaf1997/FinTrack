import { BrainCircuit, Download, LineChart as LineChartIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { exportReport, getDailyReport, getMonthlyReport, getWeeklyReport } from '../api/reports'
import { getErrorMessage } from '../api/client'
import IncomeExpenseBars, { type IncomeExpenseBarPoint } from '../components/charts/IncomeExpenseBars'
import SpendingLineChart, { type SpendingPoint } from '../components/charts/SpendingLineChart'
import BudgetProgress from '../components/reports/BudgetProgress'
import CategoryComparison from '../components/reports/CategoryComparison'
import PeriodNavigator from '../components/reports/PeriodNavigator'
import ReportHighlights from '../components/reports/ReportHighlights'
import { useAuth } from '../context/AuthContext'
import type { DailyReport, MonthlyReport, WeeklyReport } from '../types/reports'
import type { LayoutContext } from '../types/transaction'
import { formatAmount } from '../utils/format'
import {
  currentPeriodValue,
  endOfWeek,
  isCurrentPeriod,
  startOfWeek,
  todayKey,
  type ReportPeriod,
} from '../utils/period'

type ReportData = DailyReport | WeeklyReport | MonthlyReport

const isReportPeriod = (value: string | null): value is ReportPeriod =>
  value === 'daily' || value === 'weekly' || value === 'monthly'

const pad = (value: number) => String(value).padStart(2, '0')

const dayName = (date: string) => {
  const parsed = new Date(`${date}T12:00:00Z`)
  return parsed.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })
}

const monthDayLabel = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

const timezoneLabel = (timezone: string) => {
  const city = timezone.split('/').at(-1)?.replace(/_/g, ' ')
  return `${city || timezone} time`
}

function SkeletonBlock({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-100 ${className}`} />
}

function ReportSkeleton({ monthly }: { monthly: boolean }) {
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => <SkeletonBlock key={index} className="h-28" />)}
      </section>
      <section className="grid gap-5 lg:grid-cols-5">
        <SkeletonBlock className="h-[360px] lg:col-span-3" />
        <SkeletonBlock className="h-[360px] lg:col-span-2" />
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <SkeletonBlock className="h-[340px]" />
        <SkeletonBlock className="h-[340px] lg:col-span-2" />
      </section>
      {monthly && <SkeletonBlock className="h-64" />}
    </div>
  )
}

export default function Reports() {
  const { user } = useAuth()
  const { refreshKey } = useOutletContext<LayoutContext>()
  const [params, setParams] = useSearchParams()
  const tab = isReportPeriod(params.get('tab')) ? params.get('tab') as ReportPeriod : 'daily'
  const today = todayKey()
  const period = tab === 'monthly'
    ? params.get('month') ?? params.get('date')?.slice(0, 7) ?? currentPeriodValue('monthly')
    : params.get('date') ?? today
  const reportKey = `${tab}:${period}`
  const [reportState, setReportState] = useState<{ key: string; data: ReportData } | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [exportError, setExportError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [exporting, setExporting] = useState(false)
  const currency = user?.currency ?? 'ETB'
  const report = reportState?.key === reportKey ? reportState.data : null
  const current = isCurrentPeriod(tab, period)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    setReportState(null)
    const request = tab === 'daily'
      ? getDailyReport(period)
      : tab === 'weekly'
        ? getWeeklyReport(period)
        : getMonthlyReport(period)
    request
      .then((data) => {
        if (active) setReportState({ key: reportKey, data })
      })
      .catch((error: unknown) => {
        if (active) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [tab, period, reportKey, refreshKey, retryKey])

  const updatePeriod = (next: string) => {
    setParams(
      tab === 'monthly'
        ? { tab, month: next }
        : { tab, date: next },
      { replace: true },
    )
  }

  const selectTab = (nextTab: ReportPeriod) => {
    let nextPeriod: string
    if (nextTab === 'monthly') {
      nextPeriod = tab === 'monthly' ? period : period.slice(0, 7)
    } else if (tab === 'monthly') {
      nextPeriod = period === currentPeriodValue('monthly') ? today : `${period}-01`
    } else {
      nextPeriod = period
    }
    setParams(
      nextTab === 'monthly'
        ? { tab: nextTab, month: nextPeriod }
        : { tab: nextTab, date: nextPeriod },
      { replace: true },
    )
  }

  const handleExport = async () => {
    setExportError('')
    setExporting(true)
    try {
      const blob = await exportReport(tab, period)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const periodKey = tab === 'weekly'
        ? `${startOfWeek(period)}-${endOfWeek(period)}`
        : period
      link.href = url
      link.download = `fintrack-report-${tab}-${periodKey}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (error) {
      setExportError(getErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  const activeRetry = exportError
    ? () => void handleExport()
    : () => setRetryKey((key) => key + 1)

  const reportTimezone = report?.timezone
  const chartSubtitle = reportTimezone ? `· ${timezoneLabel(reportTimezone)}` : ''

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-sidebar">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn everyday money moves into meaningful insights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting || loading || !report}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <Download size={16} />
          {exporting ? 'Exporting...' : 'Export'}
        </button>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="tablist" aria-label="Report period" className="grid grid-cols-3 rounded-xl border border-border bg-card p-1 sm:inline-flex">
          {(['daily', 'weekly', 'monthly'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => selectTab(value)}
              className={`rounded-lg px-4 py-2 text-sm font-medium capitalize transition-colors ${
                tab === value
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <PeriodNavigator period={tab} value={period} onChange={updatePeriod} />
      </div>

      {(loadError || exportError) && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-expense">
          <span>{loadError || exportError}</span>
          <button type="button" onClick={activeRetry} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-red-700 shadow-sm hover:bg-red-100">
            Retry
          </button>
        </div>
      )}

      {loading || !report ? (
        <ReportSkeleton monthly={tab === 'monthly'} />
      ) : (
        <ReportDashboard
          period={tab}
          current={current}
          data={report}
          currency={currency}
          chartSubtitle={chartSubtitle}
        />
      )}
    </div>
  )
}

function ReportDashboard({
  period,
  current,
  data,
  currency,
  chartSubtitle,
}: {
  period: ReportPeriod
  current: boolean
  data: ReportData
  currency: string
  chartSubtitle: string
}) {
  const totals = data.totals
  const income = totals.income
  const spent = totals.expenses
  const net = period === 'monthly'
    ? (data as MonthlyReport).totals.balance
    : (data as DailyReport | WeeklyReport).totals.net
  const count = data.transactionCount
  const topCategory = data.highestSpendingCategory
  const periodName = period === 'daily' ? (current ? 'today' : 'that day')
    : period === 'weekly' ? (current ? 'this week' : 'that week')
      : (current ? 'this month' : 'that month')

  const dailyLine: SpendingPoint[] = period === 'daily'
    ? (data as DailyReport).incomeExpenseByHour.map((point) => ({
        label: `${point.hour}:00`,
        value: point.expenses,
        tooltipLabel: `${pad(point.hour)}:00 - ${pad((point.hour + 1) % 24)}:00`,
      }))
    : []
  const weeklyLine: SpendingPoint[] = period === 'weekly'
    ? (data as WeeklyReport).daily.map((point) => ({
        label: `${dayName(point.date)} ${Number(point.date.slice(-2))}`,
        value: point.expenses,
        tooltipLabel: new Date(`${point.date}T12:00:00Z`).toLocaleDateString(undefined, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        }),
      }))
    : []
  const monthlyData = period === 'monthly' ? data as MonthlyReport : null
  const monthlyLine: SpendingPoint[] = monthlyData
    ? monthlyData.weeks.map((week) => ({
        label: `Wk ${week.week}`,
        value: week.expenses,
        tooltipLabel: `Week ${week.week} · ${monthDayLabel(week.start)}–${monthDayLabel(week.end)} · ${formatAmount(week.expenses, currency, { fixedDecimals: true })}`,
      }))
    : []

  let spendingTitle: string
  let spendingSubtitle: string
  let spendingPoints: SpendingPoint[]
  let barTitle: string
  let barSubtitle: string
  let barData: IncomeExpenseBarPoint[]
  let selectedBarLabel: string | undefined

  if (period === 'daily') {
    const daily = data as DailyReport
    spendingTitle = 'Spending by hour'
    spendingSubtitle = `Hour of the day vs amount ${chartSubtitle}`
    spendingPoints = dailyLine
    barTitle = 'Income vs expenses'
    barSubtitle = 'By time of day'
    barData = daily.incomeExpenseByPeriod.map((item) => ({
      label: item.label,
      income: item.income,
      expenses: item.expenses,
    }))
  } else if (period === 'weekly') {
    const weekly = data as WeeklyReport
    spendingTitle = 'Spending by day'
    spendingSubtitle = `Day of the week vs amount ${chartSubtitle}`
    spendingPoints = weeklyLine
    barTitle = 'Income vs expenses'
    barSubtitle = 'By day'
    barData = weekly.daily.map((item) => ({
      label: dayName(item.date),
      income: item.income,
      expenses: item.expenses,
    }))
  } else {
    const monthly = data as MonthlyReport
    spendingTitle = 'Spending by week'
    spendingSubtitle = `Week of the month vs amount ${chartSubtitle}`
    spendingPoints = monthlyLine
    barTitle = 'Income vs expenses'
    barSubtitle = 'Monthly history'
    barData = monthly.history.map((item) => ({
      label: new Date(`${item.month}-01T12:00:00Z`).toLocaleDateString(undefined, {
        month: 'short',
        timeZone: 'UTC',
      }) + ` ${item.month.slice(-2)}`,
      income: item.income,
      expenses: item.expenses,
    }))
    selectedBarLabel = barData.find((item) => item.label.startsWith(
      new Date(`${monthly.month}-01T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }),
    ) && item.label.endsWith(monthly.month.slice(-2)))?.label
  }

  const netTone = net >= 0 ? 'border-emerald-100 bg-emerald-50' : 'border-red-100 bg-red-50'
  const netColor = net >= 0 ? 'text-emerald-700' : 'text-red-600'

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label={`Income ${periodName}`} value={formatAmount(income, currency, { fixedDecimals: true })} color="text-emerald-700" />
        <StatCard label={`Spent ${periodName}`} value={formatAmount(spent, currency, { fixedDecimals: true })} color="text-foreground" />
        <StatCard label="Net" value={formatAmount(net, currency, { fixedDecimals: true })} color={netColor} className={netTone} />
        <StatCard label="Transactions" value={String(count)} color="text-foreground" />
        <article className="min-h-28 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">Highest spending category</p>
          <p className="mt-2 truncate text-lg font-bold text-foreground">{topCategory?.name ?? '-'}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {topCategory ? formatAmount(topCategory.total, currency, { fixedDecimals: true }) : 'No spending in this period.'}
          </p>
        </article>
      </section>

      <section className="grid gap-5 lg:grid-cols-5">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">{spendingTitle}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{spendingSubtitle}</p>
            </div>
            <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-primary"><LineChartIcon size={16} /></span>
          </div>
          {spent > 0
            ? <SpendingLineChart data={spendingPoints} currency={currency} period={period} />
            : <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">No spending in this period.</div>}
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">{barTitle}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{barSubtitle}</p>
            </div>
            <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-primary"><BrainCircuit size={16} /></span>
          </div>
          {barData.some((item) => item.income > 0 || item.expenses > 0)
            ? <IncomeExpenseBars data={barData} currency={currency} selectedLabel={selectedBarLabel} />
            : <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">No activity in this period.</div>}
        </article>
      </section>

      <section className="grid items-start gap-5 lg:grid-cols-3">
        <ReportHighlights period={period} data={data} currency={currency} />
        <div className="lg:col-span-2">
          <CategoryComparison categories={data.categories} total={spent} currency={currency} />
        </div>
      </section>

      {period === 'monthly' && monthlyData && (
        <BudgetProgress data={monthlyData.budgetPerformance} currency={currency} />
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  color,
  className = '',
}: {
  label: string
  value: string
  color: string
  className?: string
}) {
  return (
    <article className={`min-h-28 rounded-2xl border border-border bg-card p-4 shadow-sm ${className}`}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-3 break-words text-lg font-bold tracking-tight ${color}`}>{value}</p>
    </article>
  )
}
