import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { getDailyReport, getMonthlyReport, getWeeklyReport } from '../api/reports'
import { getErrorMessage } from '../api/client'
import CashFlowChart from '../components/charts/CashFlowChart'
import HourlyChart from '../components/charts/HourlyChart'
import IncomeExpenseBars from '../components/charts/IncomeExpenseBars'
import MonthlyHistoryChart from '../components/charts/MonthlyHistoryChart'
import SpendingDonut from '../components/charts/SpendingDonut'
import MonthPicker, { currentMonthValue, monthLabel } from '../components/MonthPicker'
import { useAuth } from '../context/AuthContext'
import type { LayoutContext } from '../types/transaction'
import type { DailyReport, MonthlyReport, WeeklyReport } from '../types/reports'
import { formatAmount } from '../utils/format'

type Tab = 'daily' | 'weekly' | 'monthly'

const todayValue = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date()).replace(/\//g, '-')
}
const addDays = (date: string, amount: number) => {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + amount)
  return d.toISOString().slice(0, 10)
}
const hourLabel = (hour: number) => {
  if (hour === 0) return '12:00 AM'
  if (hour === 12) return '12:00 PM'
  return `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`
}

export default function Reports() {
  const { user } = useAuth()
  const { refreshKey } = useOutletContext<LayoutContext>()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'daily'
  const today = todayValue()
  const [period, setPeriod] = useState(
    tab === 'monthly'
      ? params.get('month') || params.get('date')?.slice(0, 7) || currentMonthValue()
      : params.get('date') || today,
  )
  const [daily, setDaily] = useState<DailyReport | null>(null)
  const [weekly, setWeekly] = useState<WeeklyReport | null>(null)
  const [monthly, setMonthly] = useState<MonthlyReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const currency = user?.currency ?? 'ETB'

  useEffect(() => {
    const nextTab = (params.get('tab') as Tab) || 'daily'
    setPeriod(nextTab === 'monthly'
      ? params.get('month') || params.get('date')?.slice(0, 7) || currentMonthValue()
      : params.get('date') || today)
  }, [params, today])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const request = tab === 'daily'
      ? getDailyReport(period)
      : tab === 'weekly'
        ? getWeeklyReport(period)
        : getMonthlyReport(period)
    Promise.resolve(request)
      .then((data) => {
        if (!active) return
        if (tab === 'daily') setDaily(data as DailyReport)
        if (tab === 'weekly') setWeekly(data as WeeklyReport)
        if (tab === 'monthly') setMonthly(data as MonthlyReport)
      })
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [tab, period, refreshKey])

  const setTab = (next: Tab) => {
    const nextPeriod = next === 'monthly' ? period.slice(0, 7) || currentMonthValue() : period.length > 10 ? today : period
    setPeriod(nextPeriod)
    setParams(next === 'monthly'
      ? { tab: next, month: nextPeriod }
      : { tab: next, date: nextPeriod }, { replace: true })
  }

  const changePeriod = (next: string) => {
    setPeriod(next)
    setParams(tab === 'monthly' ? { tab, month: next } : { tab, date: next }, { replace: true })
  }

  const future = tab === 'daily' ? period >= today : tab === 'weekly' ? addDays(period, 7) > today : period >= today.slice(0, 7)
  const navLabel = tab === 'daily'
    ? new Date(`${period}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    : tab === 'weekly' && weekly
      ? `${new Date(`${weekly.start}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} - ${new Date(`${weekly.end}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
      : monthLabel(period)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-sidebar">Reports</h1>
        <div className="inline-flex rounded-xl border border-border bg-card p-1">
          {(['daily', 'weekly', 'monthly'] as Tab[]).map((item) => (
            <button key={item} type="button" onClick={() => setTab(item)} className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${tab === item ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'}`}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <section className="flex items-center justify-between rounded-2xl border border-border bg-card px-3 py-2 shadow-sm">
        <button type="button" onClick={() => tab === 'monthly' ? changePeriod(addMonth(period, -1)) : changePeriod(addDays(period, tab === 'daily' ? -1 : -7))} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
          <ChevronLeft size={18} />
        </button>
        {tab === 'monthly'
          ? <MonthPicker value={period} onChange={changePeriod} />
          : <p className="text-sm font-semibold text-foreground">{navLabel}</p>}
        <button type="button" disabled={future} onClick={() => tab === 'monthly' ? changePeriod(addMonth(period, 1)) : changePeriod(addDays(period, tab === 'daily' ? 1 : 7))} className="rounded-lg p-2 text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40">
          <ChevronRight size={18} />
        </button>
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-expense">{error}</div>}

      {tab === 'daily' && <DailyView data={daily} loading={loading} currency={currency} />}
      {tab === 'weekly' && <WeeklyView data={weekly} loading={loading} currency={currency} />}
      {tab === 'monthly' && <MonthlyView data={monthly} loading={loading} currency={currency} />}
    </div>
  )
}

const addMonth = (month: string, amount: number) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + amount, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function SkeletonGrid() {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0,1,2,3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100" />)}</div>
}

function DailyView({ data, loading, currency }: { data: DailyReport | null; loading: boolean; currency: string }) {
  if (loading && !data) return <SkeletonGrid />
  if (!data) return null
  const periodShare = (amount: number) => data.totals.expenses ? Math.round(amount / data.totals.expenses * 100) : 0
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary title="Total spent" value={formatAmount(data.totals.expenses, currency)} />
        <Summary title="Total income" value={formatAmount(data.totals.income, currency)} />
        <Summary title="Transactions" value={String(data.transactionCount)} />
        <Summary title="Highest spending hour" value={data.highestSpendingHour ? hourLabel(data.highestSpendingHour.hour) : 'No spending'} />
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold">Spending by hour</h2>
          {data.totals.expenses > 0 ? <HourlyChart data={data.hourly} peakHour={data.highestSpendingHour?.hour ?? null} currency={currency} /> : <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">No spending on this day.</div>}
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold">Time of day</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {Object.entries(data.periods).map(([name, amount]) => <div key={name} className="rounded-xl bg-background p-3"><p className="text-xs capitalize text-muted-foreground">{name}</p><p className="mt-1 font-bold">{formatAmount(amount, currency)}</p><p className="text-[11px] text-muted-foreground">{periodShare(amount)}%</p></div>)}
          </div>
        </article>
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold">Highlights</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div><p className="text-xs text-muted-foreground">Top category</p><p className="mt-1 font-medium">{data.highestSpendingCategory ? `${data.highestSpendingCategory.name} · ${formatAmount(data.highestSpendingCategory.total, currency)}` : 'No spending on this day.'}</p></div>
            <div><p className="text-xs text-muted-foreground">Most expensive transaction</p><p className="mt-1 font-medium">{data.mostExpensiveTransaction ? `${data.mostExpensiveTransaction.description} · ${formatAmount(data.mostExpensiveTransaction.amount, currency)}` : 'No transactions.'}</p></div>
          </div>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold">Category breakdown</h2>
          <SpendingDonut categories={data.categories} total={data.totals.expenses} currency={currency} />
          <Link to={`/transactions?from=${data.date}&to=${data.date}`} className="mt-4 inline-block text-sm font-semibold text-primary">View transactions →</Link>
        </article>
      </section>
    </>
  )
}

function ChangeChip({ value, inverseRed = false }: { value: number | null; inverseRed?: boolean }) {
  if (value === null) return null
  const good = inverseRed ? value <= 0 : value >= 0
  return <span className={`ml-2 rounded-full px-2 py-1 text-[10px] font-semibold ${good ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{value >= 0 ? '▲' : '▼'} {Math.abs(value)}%</span>
}

function WeeklyView({ data, loading, currency }: { data: WeeklyReport | null; loading: boolean; currency: string }) {
  if (loading && !data) return <SkeletonGrid />
  if (!data) return null
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3">
        <Summary title="Expenses" value={formatAmount(data.totals.expenses, currency)} chip={<ChangeChip value={data.change.expenses} inverseRed />} />
        <Summary title="Income" value={formatAmount(data.totals.income, currency)} chip={<ChangeChip value={data.change.income} />} />
        <Summary title="Net" value={formatAmount(data.totals.net, currency)} />
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold">Income & expenses</h2>
          {data.totals.income || data.totals.expenses ? <IncomeExpenseBars data={data.daily} currency={currency} /> : <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">No transactions this week.</div>}
          {data.mostExpensiveDay && <p className="text-xs text-muted-foreground">Most expensive day: {new Date(`${data.mostExpensiveDay.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })} - {formatAmount(data.mostExpensiveDay.total, currency)}</p>}
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold">Category breakdown</h2>
          <SpendingDonut categories={data.categories} total={data.totals.expenses} currency={currency} />
          <Link to={`/transactions?from=${data.start}&to=${data.end}`} className="mt-4 inline-block text-sm font-semibold text-primary">View transactions →</Link>
        </article>
      </section>
    </>
  )
}

function MonthlyView({ data, loading, currency }: { data: MonthlyReport | null; loading: boolean; currency: string }) {
  if (loading && !data) return <SkeletonGrid />
  if (!data) return null
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary title="Income" value={formatAmount(data.totals.income, currency)} chip={<ChangeChip value={data.change.income} />} />
        <Summary title="Expenses" value={formatAmount(data.totals.expenses, currency)} chip={<ChangeChip value={data.change.expenses} inverseRed />} />
        <Summary title="Remaining balance" value={formatAmount(data.totals.balance, currency)} />
        <Summary title="Saved this month" value={formatAmount(data.savings.contributed, currency)} />
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold">Daily trend</h2>
          {data.totals.income || data.totals.expenses ? <CashFlowChart data={data.daily} currency={currency} /> : <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">No activity this month.</div>}
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Budget performance</h2><Link to="/budgets" className="text-xs font-semibold text-primary">Manage budgets</Link></div>
          {data.budgetPerformance.items.length === 0 ? <p className="mt-5 text-sm text-muted-foreground">No budgets for this month.</p> : <div className="mt-4 space-y-4">{data.budgetPerformance.items.map((item) => (
            <div key={item.categoryName}><div className="flex justify-between text-xs"><span>{item.categoryName}</span><span>{formatAmount(item.spent, currency)} / {formatAmount(item.amount, currency)}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${item.status === 'exceeded' ? 'bg-red-500' : item.status === 'warning' ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${Math.min(item.percent, 100)}%` }} /></div></div>
          ))}</div>}
        </article>
      </section>
      <section className="grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold">6-month history</h2>
          <MonthlyHistoryChart data={data.history} currency={currency} />
        </article>
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold">Category breakdown</h2>
          <SpendingDonut categories={data.categories} total={data.totals.expenses} currency={currency} />
        </article>
      </section>
    </>
  )
}

function Summary({ title, value, chip }: { title: string; value: string; chip?: ReactNode }) {
  return <article className="min-h-[110px] rounded-2xl border border-border bg-card p-5 shadow-sm"><p className="text-xs text-muted-foreground">{title}</p><div className="mt-3 flex items-center text-xl font-bold text-foreground">{value}{chip}</div></article>
}
