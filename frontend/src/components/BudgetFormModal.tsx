import { useEffect, useState, type FormEvent } from 'react'
import { createBudget, updateBudget } from '../api/budgets'
import { listCategories } from '../api/categories'
import { getErrorMessage } from '../api/client'
import type { Budget } from '../types/budget'
import type { Category } from '../types/transaction'
import { isValidAmount } from '../utils/format'
import FormField, { controlClass, primaryButtonClass, secondaryButtonClass } from './FormField'
import Modal from './Modal'

interface BudgetFormModalProps {
  month: string
  budget?: Budget
  existingCategoryIds: string[]
  onClose: () => void
  onSaved: () => void
}

export default function BudgetFormModal({
  month,
  budget,
  existingCategoryIds,
  onClose,
  onSaved,
}: BudgetFormModalProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState(budget ? String(budget.amount) : '')
  const [amountError, setAmountError] = useState('')
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    listCategories('expense')
      .then(setCategories)
      .catch((error: unknown) => setApiError(getErrorMessage(error)))
  }, [])

  const availableCategories = categories.filter(
    (category) => !existingCategoryIds.includes(category.id),
  )

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setApiError('')
    if (!isValidAmount(amount)) {
      setAmountError('Enter an amount greater than 0 (max 2 decimals)')
      return
    }
    if (!budget && !categoryId) {
      setApiError('Choose an expense category')
      return
    }
    setAmountError('')
    setSubmitting(true)
    try {
      if (budget) {
        await updateBudget(budget.id, Number(amount))
      } else {
        await createBudget({ categoryId, month, amount: Number(amount) })
      }
      onSaved()
      onClose()
    } catch (error) {
      setApiError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <Modal title={budget ? 'Edit budget' : 'Add budget'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{apiError}</p>}
        {budget ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">Category</p>
            <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{budget.categoryName}</p>
          </div>
        ) : (
          <FormField label="Expense category" htmlFor="budget-category">
            <select
              id="budget-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={controlClass}
            >
              <option value="">Select a category</option>
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            {categories.length > 0 && availableCategories.length === 0 && (
              <p className="text-xs text-muted-foreground">Every expense category already has a budget this month.</p>
            )}
          </FormField>
        )}
        <FormField label="Monthly amount" htmlFor="budget-amount" error={amountError}>
          <input
            id="budget-amount"
            autoFocus
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className={controlClass}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={submitting || (!budget && availableCategories.length === 0)} className={primaryButtonClass}>
            {submitting ? 'Saving...' : budget ? 'Save changes' : 'Add budget'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
