import { useEffect, useState, type FormEvent } from 'react'
import { listCategories } from '../api/categories'
import { getErrorMessage } from '../api/client'
import { createTransaction, updateTransaction } from '../api/transactions'
import {
  PAYMENT_METHODS,
  type Category,
  type Transaction,
  type TransactionType,
} from '../types/transaction'
import { isValidAmount, toLocalInputValue } from '../utils/format'
import FormField, {
  controlClass,
  primaryButtonClass,
  secondaryButtonClass,
} from './FormField'
import Modal from './Modal'

interface TransactionFormModalProps {
  transaction?: Transaction
  defaultType?: TransactionType
  onClose: () => void
  onSaved: () => void
}

type Errors = { amount?: string; occurredAt?: string; description?: string; notes?: string }

export default function TransactionFormModal({
  transaction,
  defaultType = 'expense',
  onClose,
  onSaved,
}: TransactionFormModalProps) {
  const editing = Boolean(transaction)
  const [type, setType] = useState<TransactionType>(transaction?.type ?? defaultType)
  const [categories, setCategories] = useState<Category[]>([])
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '')
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '')
  const [source, setSource] = useState(transaction?.source ?? '')
  const [description, setDescription] = useState(transaction?.description ?? '')
  const [occurredAt, setOccurredAt] = useState(toLocalInputValue(transaction?.occurredAt))
  const [paymentMethod, setPaymentMethod] = useState(transaction?.paymentMethod ?? '')
  const [account, setAccount] = useState(transaction?.account ?? '')
  const [notes, setNotes] = useState(transaction?.notes ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch((error) => setApiError(getErrorMessage(error)))
  }, [])

  const typeCategories = categories.filter((category) => category.type === type)

  const changeType = (next: TransactionType) => {
    setType(next)
    setCategoryId('')
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setApiError('')

    const found: Errors = {}
    if (!isValidAmount(amount)) found.amount = 'Enter an amount greater than 0 (max 2 decimals)'
    if (!occurredAt || Number.isNaN(new Date(occurredAt).getTime())) {
      found.occurredAt = 'Date and time are required'
    }
    if (description.trim().length > 200) found.description = 'Max 200 characters'
    if (notes.trim().length > 500) found.notes = 'Max 500 characters'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const payload = {
      type,
      amount: Number(amount),
      categoryId: categoryId || null,
      source: type === 'income' ? source.trim() || null : null,
      description: description.trim() || null,
      paymentMethod: paymentMethod || null,
      account: account.trim() || null,
      notes: notes.trim() || null,
      occurredAt: new Date(occurredAt).toISOString(),
    }

    setSubmitting(true)
    try {
      if (transaction) {
        await updateTransaction(transaction.id, payload)
      } else {
        await createTransaction(payload)
      }
      onSaved()
      onClose()
    } catch (error) {
      setApiError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit transaction' : `Add ${type}`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{apiError}</p>
        )}

        {editing ? (
          <p className="text-sm text-muted-foreground">
            Type: <span className="font-medium capitalize text-foreground">{type}</span>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(['expense', 'income'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => changeType(option)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize ${
                  type === option ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Amount" htmlFor="tx-amount" error={errors.amount}>
            <input
              id="tx-amount"
              autoFocus
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={controlClass}
            />
          </FormField>
          <FormField label="Category" htmlFor="tx-category">
            <select
              id="tx-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={controlClass}
            >
              <option value="">No category</option>
              {typeCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {type === 'income' && (
          <FormField label="Source" htmlFor="tx-source">
            <input
              id="tx-source"
              maxLength={100}
              placeholder="Where the money came from"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className={controlClass}
            />
          </FormField>
        )}

        <FormField label="Description" htmlFor="tx-description" error={errors.description}>
          <input
            id="tx-description"
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={controlClass}
          />
        </FormField>

        <FormField label="Date and time" htmlFor="tx-occurred" error={errors.occurredAt}>
          <input
            id="tx-occurred"
            type="datetime-local"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            className={controlClass}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Payment method" htmlFor="tx-payment">
            <select
              id="tx-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className={controlClass}
            >
              <option value="">Not specified</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Account (optional)" htmlFor="tx-account">
            <input
              id="tx-account"
              maxLength={100}
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              className={controlClass}
            />
          </FormField>
        </div>

        <FormField label="Notes (optional)" htmlFor="tx-notes" error={errors.notes}>
          <textarea
            id="tx-notes"
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={controlClass}
          />
        </FormField>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={primaryButtonClass}>
            {submitting ? 'Saving...' : editing ? 'Save changes' : 'Add transaction'}
          </button>
        </div>
      </form>
    </Modal>
  )
}