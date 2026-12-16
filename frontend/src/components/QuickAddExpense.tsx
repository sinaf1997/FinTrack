import { useEffect, useState, type FormEvent } from 'react'
import { listCategories } from '../api/categories'
import { getErrorMessage } from '../api/client'
import { createTransaction } from '../api/transactions'
import type { Category } from '../types/transaction'
import { isValidAmount } from '../utils/format'
import FormField, { controlClass, primaryButtonClass } from './FormField'
import Modal from './Modal'

interface QuickAddExpenseProps {
  onClose: () => void
  onSaved: () => void
}

export default function QuickAddExpense({ onClose, onSaved }: QuickAddExpenseProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [amountError, setAmountError] = useState('')
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    listCategories('expense')
      .then(setCategories)
      .catch((error) => setApiError(getErrorMessage(error)))
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setApiError('')

    if (!isValidAmount(amount)) {
      setAmountError('Enter an amount greater than 0 (max 2 decimals)')
      return
    }
    setAmountError('')

    setSubmitting(true)
    try {
      // No occurredAt: the server records the current date and time.
      await createTransaction({
        type: 'expense',
        amount: Number(amount),
        categoryId: categoryId || null,
        description: description.trim() || null,
      })
      onSaved()
      onClose()
    } catch (error) {
      setApiError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Quick Add Expense" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{apiError}</p>
        )}
        <FormField label="Amount" htmlFor="qa-amount" error={amountError}>
          <input
            id="qa-amount"
            autoFocus
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={controlClass}
          />
        </FormField>
        <FormField label="Category" htmlFor="qa-category">
          <select
            id="qa-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={controlClass}
          >
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Description" htmlFor="qa-description">
          <input
            id="qa-description"
            maxLength={200}
            placeholder="Lunch, taxi, coffee..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={controlClass}
          />
        </FormField>
        <button type="submit" disabled={submitting} className={`w-full ${primaryButtonClass}`}>
          {submitting ? 'Saving...' : 'Save expense'}
        </button>
      </form>
    </Modal>
  )
}