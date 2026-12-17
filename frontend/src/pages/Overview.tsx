import {
  ArrowDownLeft,
  ArrowUpRight,
  Lightbulb,
  Plus,
  ShieldCheck,
  Target,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { getOverview } from '../api/analytics'
import { getErrorMessage } from '../api/client'
import CashFlowChart from '../components/charts/CashFlowChart'
import SpendingDonut, { getTopSpendingCategory } from '../components/charts/SpendingDonut'
import MonthPicker, { currentMonthValue, monthLabel } from '../components/MonthPicker'
import { useAuth } from '../context/AuthContext'
import type { AnalyticsOverview } from '../types/analytics'
import type { LayoutContext } from '../types/transaction'
import { formatAmount, formatDateTime } from '../utils/format'
import HourlyChart from '../components/charts/HourlyChart'
import { getDailyReport } from '../api/reports'
import { getBudgets } from '../api/budgets'
import { listTransactions } from '../api/transactions'
import type { DailyReport } from '../types/reports'
import type { Budget } from '../types/budget'
import type { Transaction } from '../types/transaction'

const greetingForHour = (hour: number) => {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-100 ${className}`} />
}

export default function Overview() {
  const { user } = useAuth()
  const { refreshKey, openQuickAdd } = useOutletContext<LayoutContext>()
  const currentMonth = currentMonthValue(new Date())
  const [month, setMonth] = useState(currentMonth)
  const [data, setData] = useState<AnalyticsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [daily, setDaily] = useState<DailyReport | null>(null)
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [recent, setRecent] = useState<Transaction[]>([])
  const currency = user?.currency ?? 'ETB'
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'there'
  const greeting = greetingForHour(new Date().getHours())
  const monthName = useMemo(() => monthLabel(month), [month])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getOverview(month)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [month, refreshKey])

  useEffect(() => {
    let active = true
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()).replace(/\//g, '-')
    Promise.all([
      getDailyReport(today),
      getBudgets(month),
      listTransactions({ limit: 5, page: 1 }),
    ]).then(([dailyData, budgetData, transactionsData]) => {
      if (!active) return
      setDaily(dailyData)
      setBudgets(budgetData.items.slice(0, 4))
      setRecent(transactionsData.items)
    }).catch(() => undefined)
    return () => { active = false }
  }, [month, refreshKey])

  const isEmpty = data
    ? data.totals.income === 0 && data.totals.expenses === 0
    : false
  const topCategory = data ? getTopSpendingCategory(data.spendingByCategory) : undefined

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-sidebar sm:text-[28px]">
            {greeting}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here's what's happening with your money today.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker value={month} onChange={setMonth} />
          <button
            type="button"
            onClick={openQuickAdd}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
          >
            <Plus size={16} /> Quick add
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-expense">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="relative min-h-[154px] overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-5 text-white shadow-sm">
          <div className="absolute -bottom-16 -right-7 size-44 rounded-full border-[18px] border-white/[0.08]" />
          <div className="absolute -bottom-7 right-7 size-28 rounded-full border-[14px] border-white/[0.07]" />
          <div className="relative flex items-center justify-between">
            <p className="text-xs font-medium text-emerald-50">Total balance</p>
            <span className="rounded-lg bg-white/15 p-2"><Wallet size={17} /></span>
          </div>
          <div className="relative mt-3 text-[26px] font-bold tracking-tight">
            {loading && !data ? <Skeleton className="h-8 w-40 bg-white/20" /> : formatAmount(data?.totals.balance ?? 0, currency)}
          </div>
          <p className="relative mt-1 text-[11px] text-emerald-50">Available this month</p>
          <div className="relative mt-3 flex items-center gap-1.5 text-[10px] text-emerald-50">
            <ShieldCheck size={12} /> Your money at a glance
          </div>
        </article>

        <StatCard
          title="Total income"
          value={data?.totals.income ?? 0}
          currency={currency}
          loading={loading && !data}
          icon={<ArrowDownLeft size={17} />}
          iconClass="bg-emerald-50 text-income"
          footer="Money coming in · This month"
          valueClass="text-foreground"
        />
        <StatCard
          title="Total expenses"
          value={data?.totals.expenses ?? 0}
          currency={currency}
          loading={loading && !data}
          icon={<ArrowUpRight size={17} />}
          iconClass="bg-red-50 text-expense"
          footer={
            <span className="text-expense">
              {formatAmount(data?.todaySpending ?? 0, currency)} spent today
            </span>
          }
          valueClass="text-foreground"
        />
        <StatCard
          title="Total savings"
          value={data?.savings.total ?? 0}
          currency={currency}
          loading={loading && !data}
          icon={<Target size={17} />}
          iconClass="bg-violet-50 text-violet-500"
          footer={`Building your future · ${data?.savings.goalsCount ?? 0} goals`}
          valueClass="text-foreground"
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">Cash flow</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                A little perspective on your income and spending.
              </p>
            </div>
            <span className="rounded-lg border border-border px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
              {monthName}
            </span>
          </div>
          <div className="mt-5 flex items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-income" /> Income</span>
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-expense" /> Expenses</span>
            <span className="ml-auto text-[9px] font-semibold tracking-widest">IN {currency}</span>
          </div>
          <div className="mt-2">
            {loading && !data ? (
              <Skeleton className="h-[260px] w-full" />
            ) : isEmpty ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                No spending this month yet.
              </div>
            ) : data ? (
              <CashFlowChart data={data.cashFlow} currency={currency} />
            ) : (
              <div className="h-[260px]" />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px]">
            <p className="flex items-center gap-2 text-muted-foreground">
              <i className={`size-1.5 rounded-full ${data && data.totals.income > data.totals.expenses ? 'bg-primary' : 'bg-warning'}`} />
              {data && data.totals.income > data.totals.expenses
                ? 'You earned more than you spent. Nice work!'
                : 'You spent more than you earned this month.'}
            </p>
            <Link to="/reports" className="font-medium text-foreground hover:text-primary">
              View report ↗
            </Link>
          </div>
        </article>

        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">Spending breakdown</h2>
            <p className="mt-1 text-xs text-muted-foreground">Where your money goes.</p>
          </div>
          <div className="mt-3">
            {loading && !data ? (
              <div className="flex h-[300px] flex-col items-center justify-center gap-5">
                <Skeleton className="size-44 rounded-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
              </div>
            ) : data ? (
              <SpendingDonut
                categories={data.spendingByCategory}
                total={data.totals.expenses}
                currency={currency}
              />
            ) : (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No spending this month yet.
              </div>
            )}
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] text-muted-foreground">
            <Lightbulb size={14} className="mt-0.5 shrink-0 text-amber-500" />
            <span>
              {topCategory
                ? `${topCategory} is your top spending category.`
                : 'Your spending insights will appear here.'}
            </span>
          </div>
        </article>
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold text-foreground">Today by hour</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatAmount(daily?.totals.expenses ?? 0, currency)} spent today
                {daily?.highestSpendingHour ? ` · Peak at ${daily.highestSpendingHour.hour}:00` : ''}
              </p>
            </div>
            <Link to="/reports?tab=daily" className="text-xs font-semibold text-primary">View report ↗</Link>
          </div>
          {daily ? (
            <HourlyChart data={daily.hourly} peakHour={daily.highestSpendingHour?.hour ?? null} currency={currency} />
          ) : <Skeleton className="mt-4 h-[280px] w-full" />}
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <h2 className="text-base font-semibold text-foreground">Budget progress</h2>
            <Link to="/budgets" className="text-xs font-semibold text-primary">View all</Link>
          </div>
          {budgets.length === 0 ? (
            <div className="mt-5 rounded-xl bg-background p-5 text-sm text-muted-foreground">
              No budgets for this month. <Link to="/budgets" className="font-semibold text-primary">Create a budget</Link>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {budgets.map((budget) => (
                <div key={budget.id}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-foreground">{budget.categoryName}</span>
                    <span className="text-muted-foreground">{formatAmount(budget.spent, currency)} / {formatAmount(budget.amount, currency)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${budget.status === 'exceeded' ? 'bg-red-500' : budget.status === 'warning' ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${Math.min(budget.percent, 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-start justify-between">
          <h2 className="text-base font-semibold text-foreground">Recent transactions</h2>
          <Link to="/transactions" className="text-xs font-semibold text-primary">View all</Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">No recent transactions.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {recent.map((transaction) => (
              <li key={transaction.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{transaction.description ?? transaction.source ?? 'Transaction'}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{transaction.categoryName ?? 'Uncategorized'} · {formatDateTime(transaction.occurredAt)}</p>
                </div>
                <span className={`shrink-0 text-sm font-semibold ${transaction.type === 'income' ? 'text-income' : 'text-expense'}`}>
                  {transaction.type === 'income' ? '+' : '-'}{formatAmount(transaction.amount, currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

interface StatCardProps {
  title: string
  value: number
  currency: string
  loading: boolean
  icon: ReactNode
  iconClass: string
  footer: ReactNode
  valueClass: string
}

function StatCard({
  title,
  value,
  currency,
  loading,
  icon,
  iconClass,
  footer,
  valueClass,
}: StatCardProps) {
  return (
    <article className="min-h-[154px] rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <span className={`rounded-lg p-2 ${iconClass}`}>{icon}</span>
      </div>
      <div className={`mt-3 text-[25px] font-bold tracking-tight ${valueClass}`}>
        {loading ? <Skeleton className="h-8 w-36" /> : formatAmount(value, currency)}
      </div>
      <div className="mt-3 text-[10px] text-muted-foreground">{footer}</div>
    </article>
  )
}
