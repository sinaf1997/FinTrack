import { useState, type FormEvent } from 'react'
import { createSavingsGoal, updateSavingsGoal } from '../api/savings'
import { getErrorMessage } from '../api/client'
import type { SavingsGoal } from '../types/savings'
import { isValidAmount } from '../utils/format'
import FormField, { controlClass, primaryButtonClass, secondaryButtonClass } from './FormField'
import Modal from './Modal'

interface SavingsGoalFormModalProps {
  goal?: SavingsGoal
  onClose: () => void
  onSaved: () => void
}

const today = () => new Date().toISOString().slice(0, 10)

export default function SavingsGoalFormModal({ goal, onClose, onSaved }: SavingsGoalFormModalProps) {
  const [name, setName] = useState(goal?.name ?? '')
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.targetAmount) : '')
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const [errors, setErrors] = useState<{ name?: string; amount?: string; date?: string }>({})
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setApiError('')
    const found: typeof errors = {}
    if (!name.trim() || name.trim().length > 100) found.name = 'Enter a name (1–100 characters)'
    if (!isValidAmount(targetAmount)) found.amount = 'Enter an amount greater than 0 (max 2 decimals)'
    if (targetDate && targetDate < today()) found.date = 'Target date must be today or later'
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    const input = {
      name: name.trim(),
      targetAmount: Number(targetAmount),
      ...(goal ? { targetDate: targetDate || null } : targetDate ? { targetDate } : {}),
    }
    try {
      if (goal) await updateSavingsGoal(goal.id, input)
      else await createSavingsGoal(input)
      onSaved()
      onClose()
    } catch (error) {
      setApiError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <Modal title={goal ? 'Edit savings goal' : 'New savings goal'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{apiError}</p>}
        <FormField label="Goal name" htmlFor="goal-name" error={errors.name}>
          <input id="goal-name" autoFocus maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={controlClass} />
        </FormField>
        <FormField label="Target amount" htmlFor="goal-target" error={errors.amount}>
          <input id="goal-target" inputMode="decimal" placeholder="0.00" value={targetAmount} onChange={(event) => setTargetAmount(event.target.value)} className={controlClass} />
        </FormField>
        <FormField label="Target date (optional)" htmlFor="goal-date" error={errors.date}>
          <input id="goal-date" type="date" min={today()} value={targetDate} onChange={(event) => setTargetDate(event.target.value)} className={controlClass} />
        </FormField>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={submitting} className={primaryButtonClass}>{submitting ? 'Saving...' : goal ? 'Save changes' : 'Create goal'}</button>
        </div>
      </form>
    </Modal>
  )
}
