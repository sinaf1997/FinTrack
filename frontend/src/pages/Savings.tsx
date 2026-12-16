import { Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { deleteSavingsGoal, getSavings } from '../api/savings'
import { getErrorMessage } from '../api/client'
import ContributionModal from '../components/ContributionModal'
import GoalHistoryModal from '../components/GoalHistoryModal'
import SavingsGoalFormModal from '../components/SavingsGoalFormModal'
import type { SavingsGoal, SavingsResponse } from '../types/savings'
import type { LayoutContext } from '../types/transaction'
import { useAuth } from '../context/AuthContext'
import { formatAmount } from '../utils/format'

export default function Savings() {
  const { refreshKey } = useOutletContext<LayoutContext>()
  const { user } = useAuth()
  const [data, setData] = useState<SavingsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [goalModal, setGoalModal] = useState<SavingsGoal | null | undefined>(undefined)
  const [contributionGoal, setContributionGoal] = useState<SavingsGoal | null>(null)
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null)
  const currency = user?.currency ?? 'ETB'

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getSavings()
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
  }, [refreshKey, revision])

  const refresh = () => setRevision((value) => value + 1)

  const removeGoal = async (goal: SavingsGoal) => {
    if (!window.confirm(`Delete "${goal.name}" and all of its contributions?`)) return
    setError('')
    try {
      await deleteSavingsGoal(goal.id)
      refresh()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-sidebar sm:text-[28px]">Savings goals</h1>
          <p className="mt-1 text-sm text-muted-foreground">Build toward the things that matter to you.</p>
        </div>
        <button type="button" onClick={() => setGoalModal(null)} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover">
          <Plus size={16} /> New goal
        </button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-expense">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Total saved" value={data?.totals.saved ?? 0} currency={currency} loading={loading && !data} />
        <SummaryCard title="Total target" value={data?.totals.target ?? 0} currency={currency} loading={loading && !data} />
        <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">Goals</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-foreground">{loading && !data ? <span className="inline-block h-7 w-16 animate-pulse rounded bg-slate-100" /> : data?.totals.goalsCount ?? 0}</p>
        </article>
      </section>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-60 animate-pulse rounded-2xl border border-border bg-card shadow-sm" />)}
        </div>
      ) : data && data.goals.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-50 text-primary"><Target size={22} /></span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">Start a savings goal</h2>
          <p className="mt-2 text-sm text-muted-foreground">Create a goal and watch your progress grow.</p>
          <button type="button" onClick={() => setGoalModal(null)} className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">Create your first goal</button>
        </div>
      ) : data ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data?.goals.map((goal) => (
            <article key={goal.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold text-foreground">{goal.name}</h2>
                <div className="flex gap-1">
                  <button type="button" aria-label={`Edit ${goal.name}`} onClick={() => setGoalModal(goal)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil size={15} /></button>
                  <button type="button" aria-label={`Delete ${goal.name}`} onClick={() => removeGoal(goal)} className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-expense"><Trash2 size={15} /></button>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Saved so far</p>
                  <p className="mt-1 font-bold text-foreground">{formatAmount(goal.saved, currency)}</p>
                </div>
                {goal.completed && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Completed</span>}
              </div>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${goal.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal.percent}>
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${goal.percent}%` }} />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-700">{goal.percent}%</span>
                <span className="text-muted-foreground">{formatAmount(goal.saved, currency)} of {formatAmount(goal.targetAmount, currency)}</span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{formatAmount(goal.remaining, currency)} to go</p>
              {goal.targetDate && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-xs text-muted-foreground">{new Date(`${goal.targetDate}T12:00:00`).toLocaleDateString()}</span>
                  {goal.daysLeft !== null && (
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${goal.daysLeft < 0 && !goal.completed ? 'bg-red-50 text-red-700' : 'bg-muted text-muted-foreground'}`}>
                      {goal.daysLeft < 0 ? 'Overdue' : `${goal.daysLeft} ${goal.daysLeft === 1 ? 'day' : 'days'} left`}
                    </span>
                  )}
                </div>
              )}
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={() => setContributionGoal(goal)} className="flex-1 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-primary-hover">Add money</button>
                <button type="button" onClick={() => setHistoryGoal(goal)} className="flex-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted">History</button>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {goalModal !== undefined && (
        <SavingsGoalFormModal
          goal={goalModal ?? undefined}
          onClose={() => setGoalModal(undefined)}
          onSaved={refresh}
        />
      )}
      {contributionGoal && (
        <ContributionModal goal={contributionGoal} onClose={() => setContributionGoal(null)} onSaved={refresh} />
      )}
      {historyGoal && (
        <GoalHistoryModal
          goal={historyGoal}
          currency={currency}
          onClose={() => setHistoryGoal(null)}
          onChanged={refresh}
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
