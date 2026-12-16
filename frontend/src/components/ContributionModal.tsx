import { useState, type FormEvent } from 'react'
import { createContribution } from '../api/savings'
import { getErrorMessage } from '../api/client'
import type { ContributionStorageMethod, SavingsGoal } from '../types/savings'
import { isValidAmount } from '../utils/format'
import FormField, { controlClass, primaryButtonClass } from './FormField'
import Modal from './Modal'

interface ContributionModalProps {
  goal: SavingsGoal
  onClose: () => void
  onSaved: () => void
}

type Errors = {
  amount?: string
  date?: string
  storageMethod?: string
  bankName?: string
  storageDescription?: string
}

const bankOptions = [
  'Commercial Bank of Ethiopia (CBE)',
  'Bank of Abyssinia',
  'Awash Bank',
  'Dashen Bank',
  'Bank of Oromia',
  'Wegagen Bank',
  'Hibret Bank',
  'Nib International Bank',
  'Cooperative Bank of Oromia',
  'Zemen Bank',
  'Amhara Bank',
  'Siinqee Bank',
] as const

const otherBankOption = '__other_bank__'

const isStorageMethod = (value: string): value is ContributionStorageMethod =>
  value === 'cash' || value === 'bank' || value === 'person' || value === 'other'

const localDateValue = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function ContributionModal({ goal, onClose, onSaved }: ContributionModalProps) {
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(localDateValue)
  const [storageMethod, setStorageMethod] = useState<ContributionStorageMethod | ''>('')
  const [bankChoice, setBankChoice] = useState('')
  const [customBankName, setCustomBankName] = useState('')
  const [personName, setPersonName] = useState('')
  const [storageDescription, setStorageDescription] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleStorageMethodChange = (next: ContributionStorageMethod | '') => {
    setStorageMethod(next)
    setBankChoice('')
    setCustomBankName('')
    setPersonName('')
    setStorageDescription('')
    setErrors((current) => ({
      ...current,
      storageMethod: undefined,
      bankName: undefined,
      storageDescription: undefined,
    }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setApiError('')
    const found: Errors = {}
    if (!isValidAmount(amount)) found.amount = 'Enter an amount greater than 0 (max 2 decimals)'
    if (!date || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) found.date = 'Enter a valid date'
    if (!storageMethod) found.storageMethod = 'Choose a storage method'

    const bankName = bankChoice === otherBankOption ? customBankName.trim() : bankChoice
    if (storageMethod === 'bank' && !bankName) found.bankName = 'Choose or enter a bank name'
    if (storageMethod === 'other' && !storageDescription.trim()) {
      found.storageDescription = 'Describe where the money is being kept'
    }

    setErrors(found)
    if (Object.keys(found).length > 0 || !storageMethod) return

    setSubmitting(true)
    try {
      await createContribution(goal.id, {
        amount: Number(amount),
        contributedAt: new Date(`${date}T12:00:00`).toISOString(),
        storageMethod,
        ...(storageMethod === 'bank' ? { bankName } : {}),
        ...(storageMethod === 'person' && personName.trim()
          ? { personName: personName.trim() }
          : {}),
        ...(storageMethod === 'other' ? { storageDescription: storageDescription.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      onSaved()
      onClose()
    } catch (error) {
      setApiError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Add money" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Add money to <span className="font-semibold text-foreground">{goal.name}</span>
        </p>
        {apiError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">
            {apiError}
          </p>
        )}

        <FormField label="Amount" htmlFor="contribution-amount" error={errors.amount}>
          <input
            id="contribution-amount"
            autoFocus
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className={controlClass}
          />
        </FormField>

        <FormField label="Date" htmlFor="contribution-date" error={errors.date}>
          <input
            id="contribution-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={controlClass}
          />
        </FormField>

        <FormField label="Storage method" htmlFor="contribution-storage" error={errors.storageMethod}>
          <select
            id="contribution-storage"
            value={storageMethod}
            onChange={(event) => {
              const value = event.target.value
              handleStorageMethodChange(isStorageMethod(value) ? value : '')
            }}
            className={controlClass}
          >
            <option value="">Select a storage method</option>
            <option value="cash">Cash</option>
            <option value="bank">Bank</option>
            <option value="person">With Another Person</option>
            <option value="other">Other</option>
          </select>
        </FormField>

        {storageMethod === 'bank' && (
          <>
            <FormField label="Bank name" htmlFor="contribution-bank" error={errors.bankName}>
              <select
                id="contribution-bank"
                value={bankChoice}
                onChange={(event) => {
                  setBankChoice(event.target.value)
                  setCustomBankName('')
                  setErrors((current) => ({ ...current, bankName: undefined }))
                }}
                className={controlClass}
              >
                <option value="">Select a bank</option>
                {bankOptions.map((bank) => <option key={bank} value={bank}>{bank}</option>)}
                <option value={otherBankOption}>Other Bank</option>
              </select>
            </FormField>
            {bankChoice === otherBankOption && (
              <FormField label="Bank name" htmlFor="contribution-custom-bank" error={errors.bankName}>
                <input
                  id="contribution-custom-bank"
                  maxLength={100}
                  value={customBankName}
                  onChange={(event) => {
                    setCustomBankName(event.target.value)
                    setErrors((current) => ({ ...current, bankName: undefined }))
                  }}
                  className={controlClass}
                />
              </FormField>
            )}
          </>
        )}

        {storageMethod === 'person' && (
          <FormField label="Person's name (optional)" htmlFor="contribution-person">
            <input
              id="contribution-person"
              maxLength={100}
              value={personName}
              onChange={(event) => setPersonName(event.target.value)}
              className={controlClass}
            />
          </FormField>
        )}

        {storageMethod === 'other' && (
          <FormField
            label="Describe the storage method"
            htmlFor="contribution-description"
            error={errors.storageDescription}
          >
            <input
              id="contribution-description"
              maxLength={200}
              value={storageDescription}
              onChange={(event) => {
                setStorageDescription(event.target.value)
                setErrors((current) => ({ ...current, storageDescription: undefined }))
              }}
              className={controlClass}
            />
          </FormField>
        )}

        <FormField label="Note (optional)" htmlFor="contribution-note">
          <textarea
            id="contribution-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={controlClass}
          />
        </FormField>

        <button type="submit" disabled={submitting} className={`w-full ${primaryButtonClass}`}>
          {submitting ? 'Adding...' : 'Add money'}
        </button>
      </form>
    </Modal>
  )
}
