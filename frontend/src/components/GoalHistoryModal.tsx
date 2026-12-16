import { useCallback, useEffect, useState } from 'react'
import { deleteContribution, getSavingsGoal } from '../api/savings'
import { getErrorMessage } from '../api/client'
import type { SavingsGoal, SavingsGoalDetail } from '../types/savings'
import { formatAmount } from '../utils/format'
import Modal from './Modal'

interface GoalHistoryModalProps {
  goal: SavingsGoal
  currency: string
  onClose: () => void
  onChanged: () => void
}

export default function GoalHistoryModal({ goal, currency, onClose, onChanged }: GoalHistoryModalProps) {
  const [detail, setDetail] = useState<SavingsGoalDetail | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    getSavingsGoal(goal.id)
      .then(setDetail)
      .catch((requestError: unknown) => setError(getErrorMessage(requestError)))
  }, [goal.id])

  useEffect(load, [load])

  const remove = async (contributionId: string) => {
    if (!window.confirm('Delete this contribution?')) return
    setError('')
    try {
      await deleteContribution(goal.id, contributionId)
      onChanged()
      load()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <Modal title={`${goal.name} history`} onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{error}</p>}
      {!detail && !error ? <p className="py-6 text-center text-sm text-muted-foreground">Loading contributions...</p> : null}
      {detail?.contributions.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No contributions yet.</p>}
      {detail && detail.contributions.length > 0 && (
        <ul className="divide-y divide-border">
          {detail.contributions.map((contribution) => (
            <li key={contribution.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{formatAmount(contribution.amount, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(contribution.contributedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Storage: <span className="font-medium text-foreground">
                    {contribution.storageMethod === 'person'
                      ? 'With Another Person'
                      : contribution.storageMethod.charAt(0).toUpperCase() + contribution.storageMethod.slice(1)}
                  </span>
                </p>
                {contribution.bankName && (
                  <p className="mt-1 text-xs text-muted-foreground">Bank: {contribution.bankName}</p>
                )}
                {contribution.personName && (
                  <p className="mt-1 text-xs text-muted-foreground">Person: {contribution.personName}</p>
                )}
                {contribution.storageDescription && (
                  <p className="mt-1 text-xs text-muted-foreground">Description: {contribution.storageDescription}</p>
                )}
                {contribution.note && (
                  <p className="mt-1 text-xs text-muted-foreground">Note: {contribution.note}</p>
                )}
              </div>
              <button type="button" onClick={() => remove(contribution.id)} className="text-xs font-medium text-expense hover:underline">Delete</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
