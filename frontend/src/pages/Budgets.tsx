import { Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { copyBudgets, deleteBudget, getBudgets } from '../api/budgets'
import { getErrorMessage } from '../api/client'
import BudgetFormModal from '../components/BudgetFormModal'
import MonthPicker, { currentMonthValue, shiftMonth } from '../components/MonthPicker'
import type { Budget, BudgetsResponse } from '../types/budget'
import type { LayoutContext } from '../types/transaction'
import { useAuth } from '../context/AuthContext'
import { formatAmount } from '../utils/format'

const tone: Record<Budget['status'], { bar: string; chip: string; label: string }> = {
  ok: { bar: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700', label: 'On track' },
  warning: { bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700', label: 'Near limit' },
  exceeded: { bar: 'bg-red-500', chip: 'bg-red-50 text-red-700', label: 'Over budget' },
}

function SkeletonCard() {
  return <div className="h-52 animate-pulse rounded-2xl border border-border bg-card shadow-sm" />
}

export default function Budgets() {
  const { refreshKey } = useOutletContext<LayoutContext>()
  const { user } = useAuth()
  const [month, setMonth] = useState(currentMonthValue())
  const [data, setData] = useState<BudgetsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [revision, setRevision] = useState(0)
  const [modalBudget, setModalBudget] = useState<Budget | null | undefined>(undefined)
  const currency = user?.currency ?? 'ETB'

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getBudgets(month)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [month, refreshKey, revision])

  const refresh = () => setRevision((value) => value + 1)

  const handleCopy = async () => {
    setError('')
    setMessage('')
    try {
      const { created } = await copyBudgets(shiftMonth(month, -1), month)
      setMessage(created ? `Copied ${created} ${created === 1 ? 'budget' : 'budgets'}` : 'Nothing to copy')
      refresh()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  const handleDelete = async (budget: Budget) => {
    if (!window.confirm(`Delete the ${budget.categoryName} budget?`)) return
    setError('')
    try {
      await deleteBudget(budget.id)
      refresh()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-sidebar sm:text-[28px]">Budgets</h1>
          <p className="mt-1 text-sm text-muted-foreground">Keep monthly spending on track.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker value={month} onChange={(value) => { setMonth(value); setMessage('') }} />
          <button type="button" onClick={() => setModalBudget(null)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover">
            <Plus size={16} /> Add budget
          </button>
          <button type="button" onClick={handleCopy} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground shadow-sm hover:bg-muted">
            <Copy size={15} /> Copy last month
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-expense">{error}</div>}
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Total budgeted" value={data?.totals.budgeted ?? 0} currency={currency} loading={loading && !data} />
        <SummaryCard title="Total spent" value={data?.totals.spent ?? 0} currency={currency} loading={loading && !data} />
        <SummaryCard title="Remaining" value={data?.totals.remaining ?? 0} currency={currency} loading={loading && !data} />
      </section>

      {loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
      ) : data && data.items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">No budgets for this month</h2>
          <p className="mt-2 text-sm text-muted-foreground">Set a spending limit to keep an eye on your expenses.</p>
          <button type="button" onClick={() => setModalBudget(null)} className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">Add your first budget</button>
        </div>
      ) : data ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.items.map((budget) => {
            const colors = tone[budget.status]
            return (
              <article key={budget.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-foreground">{budget.categoryName}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{formatAmount(budget.spent, currency)} of {formatAmount(budget.amount, currency)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" aria-label={`Edit ${budget.categoryName} budget`} onClick={() => setModalBudget(budget)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil size={15} /></button>
                    <button type="button" aria-label={`Delete ${budget.categoryName} budget`} onClick={() => handleDelete(budget)} className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-expense"><Trash2 size={15} /></button>
                  </div>
                </div>
                <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${budget.categoryName} budget progress`} aria-valuemin={0} aria-valuemax={Math.max(100, budget.percent)} aria-valuenow={budget.percent}>
                  <div className={`h-full rounded-full ${colors.bar}`} style={{ width: `${Math.min(Math.max(budget.percent, 0), 100)}%` }} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-foreground">{budget.percent}%</span>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${colors.chip}`}>{colors.label}</span>
                </div>
                <p className={`mt-4 text-xs font-medium ${budget.remaining < 0 ? 'text-expense' : 'text-muted-foreground'}`}>
                  {budget.remaining < 0 ? `Over by ${formatAmount(Math.abs(budget.remaining), currency)}` : `${formatAmount(budget.remaining, currency)} left`}
                </p>
              </article>
            )
          })}
        </section>
      ) : null}

      {modalBudget !== undefined && (
        <BudgetFormModal
          month={month}
          budget={modalBudget ?? undefined}
          existingCategoryIds={data?.items.map((item) => item.categoryId) ?? []}
          onClose={() => setModalBudget(undefined)}
          onSaved={refresh}
        />
      )}
    </div>
  )
}

function SummaryCard({ title, value, currency, loading }: { title: string; value: number; currency: string; loading: boolean }) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p className="mt-3 text-2xl font-bold tracking-tight text-foreground">{loading ? <span className="inline-block h-7 w-32 animate-pulse rounded bg-slate-100" /> : formatAmount(value, currency)}</p>
    </article>
  )
}
