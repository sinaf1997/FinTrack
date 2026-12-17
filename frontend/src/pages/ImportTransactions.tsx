import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { commitImport, previewImport } from '../api/import'
import { listCategories } from '../api/categories'
import { getErrorMessage } from '../api/client'
import { controlClass, primaryButtonClass, secondaryButtonClass } from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import type { Category, LayoutContext } from '../types/transaction'
import type { ImportPreviewRow, ImportRow } from '../types/import'
import { autoGuess, parseCsvText, parseDateByFormat } from '../utils/csv'
import { formatAmount } from '../utils/format'

type AmountMode = 'single' | 'separate' | 'typed'
type ReviewRow = ImportRow & { status: 'new' | 'possible_duplicate' | 'duplicate' | 'invalid'; reason?: string; include: boolean }

export default function ImportTransactions() {
  const { user } = useAuth()
  const { refreshKey } = useOutletContext<LayoutContext>()
  void refreshKey
  const [step, setStep] = useState(1)
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [error, setError] = useState('')
  const [dateColumn, setDateColumn] = useState('')
  const [descriptionColumn, setDescriptionColumn] = useState('')
  const [timeColumn, setTimeColumn] = useState('')
  const [amountMode, setAmountMode] = useState<AmountMode>('single')
  const [amountColumn, setAmountColumn] = useState('')
  const [debitColumn, setDebitColumn] = useState('')
  const [creditColumn, setCreditColumn] = useState('')
  const [typeColumn, setTypeColumn] = useState('')
  const [incomeText, setIncomeText] = useState('income')
  const [expenseText, setExpenseText] = useState('expense')
  const [dateFormat, setDateFormat] = useState<'auto' | 'ymd' | 'dmy' | 'mdy'>('auto')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [account, setAccount] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([])
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null)
  const currency = user?.currency ?? 'ETB'

  useEffect(() => { listCategories().then(setCategories).catch(() => setCategories([])) }, [])

  useEffect(() => {
    if (step !== 3) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [step])

  const uploadFile = async (file?: File) => {
    setError('')
    setResult(null)
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) return setError('Please choose a CSV file.')
    if (file.size > 5 * 1024 * 1024) return setError('File must be 5 MB or smaller.')
    try {
      const text = await file.text()
      const parsed = parseCsvText(text)
      if (parsed.rows.length > 2000) return setError('CSV must contain at most 2000 rows.')
      if (parsed.rows.length === 0) return setError('The CSV contains no data rows.')
      setFileName(file.name)
      setHeaders(parsed.headers)
      setRows(parsed.rows)
      setDateColumn(autoGuess(parsed.headers, ['date']))
      setDescriptionColumn(autoGuess(parsed.headers, ['description', 'details', 'narration']))
      setAmountColumn(autoGuess(parsed.headers, ['amount']))
      setDebitColumn(autoGuess(parsed.headers, ['debit']))
      setCreditColumn(autoGuess(parsed.headers, ['credit']))
      setTypeColumn(autoGuess(parsed.headers, ['type']))
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const normalizedPreview = useMemo(() => rows.slice(0, 5).map((row, index) => normalizeRow(row, index)), [rows, dateColumn, descriptionColumn, timeColumn, amountMode, amountColumn, debitColumn, creditColumn, typeColumn, incomeText, expenseText, dateFormat])

  const normalizeRow = (row: Record<string, string>, rowIndex: number): ImportRow | null => {
    const occurredAt = dateColumn ? parseDateByFormat(row[dateColumn] ?? '', dateFormat, timeColumn ? row[timeColumn] ?? '' : '') : null
    let amount = 0
    let type: 'income' | 'expense' = 'expense'
    if (amountMode === 'separate') {
      const debit = Number((row[debitColumn] ?? '').replace(/,/g, ''))
      const credit = Number((row[creditColumn] ?? '').replace(/,/g, ''))
      if (credit > 0) { amount = credit; type = 'income' } else if (debit > 0) { amount = debit; type = 'expense' }
    } else if (amountMode === 'typed') {
      amount = Math.abs(Number((row[amountColumn] ?? '').replace(/,/g, '')))
      const typeText = (row[typeColumn] ?? '').trim().toLowerCase()
      type = typeText === incomeText.trim().toLowerCase() ? 'income' : 'expense'
    } else {
      const signed = Number((row[amountColumn] ?? '').replace(/,/g, ''))
      amount = Math.abs(signed)
      type = signed >= 0 ? 'income' : 'expense'
    }
    if (!occurredAt || !Number.isFinite(amount) || amount <= 0) return null
    return {
      rowIndex,
      occurredAt,
      type,
      amount: Math.round(amount * 100) / 100,
      description: row[descriptionColumn]?.trim() || undefined,
      paymentMethod: paymentMethod || undefined,
      account: account || undefined,
    }
  }

  const openReview = async () => {
    setError('')
    const normalized = rows.map((row, index) => normalizeRow(row, index))
    const valid = normalized.filter((row): row is ImportRow => row !== null)
    if (valid.length === 0) return setError('No valid rows found. Check the column mappings and date format.')
    setReviewLoading(true)
    try {
      const preview = await previewImport(valid)
      const previewByIndex = new Map(preview.rows.map((item) => [item.rowIndex, item]))
      const next: ReviewRow[] = rows.map((row, index) => {
        const normalizedRow = normalizeRow(row, index)
        if (!normalizedRow) return { rowIndex: index, occurredAt: '', type: 'expense', amount: 0, status: 'invalid', reason: 'Invalid date or amount', include: false }
        const previewRow = previewByIndex.get(index) as ImportPreviewRow | undefined
        const status = previewRow?.status ?? 'new'
        return {
          ...normalizedRow,
          categoryId: previewRow?.suggestedCategoryId ?? undefined,
          status,
          include: status === 'new',
        }
      })
      setReviewRows(next)
      setPage(1)
      setStep(3)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setReviewLoading(false)
    }
  }

  const updateReview = (rowIndex: number, patch: Partial<ReviewRow>) =>
    setReviewRows((current) => current.map((row) => row.rowIndex === rowIndex ? { ...row, ...patch } : row))

  const validRows = reviewRows.filter((row) => row.status !== 'invalid')
  const importCount = reviewRows.filter((row) => row.include && row.status !== 'invalid').length
  const skippedCount = reviewRows.filter((row) => !row.include || row.status === 'invalid').length
  const filtered = reviewRows.filter((row) => filter === 'all' || row.status === filter)
  const pageCount = Math.max(1, Math.ceil(filtered.length / 100))
  const paged = filtered.slice((page - 1) * 100, page * 100)

  const commit = async () => {
    if (!window.confirm(`Import ${importCount} transactions and skip ${skippedCount}?`)) return
    setError('')
    try {
      const data = validRows.map(({ status, reason, include, ...row }) => ({ ...row, include }))
      const result = await commitImport(data)
      setResult(result)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const sampleCsv = 'Date,Description,Amount,Type\n2026-12-16,Breakfast,-80,expense\n2026-12-16,Allowance,5000,income'
  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([sampleCsv], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'fintrack-import-sample.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-sidebar">Import transactions</h1>
        <a href="#" onClick={(event) => { event.preventDefault(); downloadSample() }} className="text-sm font-semibold text-primary">Download sample CSV</a>
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-card p-2 text-center text-sm">
        {['Upload', 'Map columns', 'Review'].map((label, index) => <button key={label} type="button" onClick={() => index + 1 < step && setStep(index + 1)} className={`rounded-xl py-2 font-medium ${step === index + 1 ? 'bg-primary text-white' : 'text-muted-foreground'}`}>{index + 1}. {label}</button>)}
      </div>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-expense">{error}</div>}

      {step === 1 && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <label className="flex min-h-52 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-background text-center">
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => uploadFile(event.target.files?.[0])} />
            <p className="font-semibold text-foreground">{fileName || 'Drop a CSV here or choose a file'}</p>
            <p className="mt-2 text-xs text-muted-foreground">CSV only · 5 MB · up to 2000 rows</p>
          </label>
          {fileName && <div className="mt-4 flex justify-end"><button type="button" className={primaryButtonClass} onClick={() => setStep(2)}>Continue</button></div>}
        </section>
      )}

      {step === 2 && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm">Date column<select className={controlClass} value={dateColumn} onChange={(e) => setDateColumn(e.target.value)}><option value="">Select...</option>{headers.map((h) => <option key={h}>{h}</option>)}</select></label>
            <label className="text-sm">Description column<select className={controlClass} value={descriptionColumn} onChange={(e) => setDescriptionColumn(e.target.value)}><option value="">None</option>{headers.map((h) => <option key={h}>{h}</option>)}</select></label>
            <label className="text-sm">Optional time column<select className={controlClass} value={timeColumn} onChange={(e) => setTimeColumn(e.target.value)}><option value="">None</option>{headers.map((h) => <option key={h}>{h}</option>)}</select></label>
            <label className="text-sm">Date format<select className={controlClass} value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)}><option value="auto">Auto-detect</option><option value="ymd">YYYY-MM-DD</option><option value="dmy">DD/MM/YYYY</option><option value="mdy">MM/DD/YYYY</option></select></label>
            <label className="text-sm">Payment method<input className={controlClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} /></label>
            <label className="text-sm">Account name<input className={controlClass} value={account} onChange={(e) => setAccount(e.target.value)} /></label>
          </div>
          <div className="mt-5">
            <p className="text-sm font-semibold">Amount mode</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {([['single', 'One signed amount'], ['separate', 'Debit / credit'], ['typed', 'Amount + type']] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setAmountMode(value)} className={`rounded-xl border px-3 py-3 text-sm ${amountMode === value ? 'border-primary bg-emerald-50 text-primary' : 'border-border'}`}>{label}</button>)}
            </div>
            {amountMode === 'single' && <label className="mt-3 block max-w-sm text-sm">Amount column<select className={controlClass} value={amountColumn} onChange={(e) => setAmountColumn(e.target.value)}><option value="">Select...</option>{headers.map((h) => <option key={h}>{h}</option>)}</select></label>}
            {amountMode === 'separate' && <div className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2"><label className="text-sm">Debit column<select className={controlClass} value={debitColumn} onChange={(e) => setDebitColumn(e.target.value)}>{headers.map((h) => <option key={h}>{h}</option>)}</select></label><label className="text-sm">Credit column<select className={controlClass} value={creditColumn} onChange={(e) => setCreditColumn(e.target.value)}>{headers.map((h) => <option key={h}>{h}</option>)}</select></label></div>}
            {amountMode === 'typed' && <div className="mt-3 grid max-w-2xl gap-3 sm:grid-cols-2"><label className="text-sm">Amount column<select className={controlClass} value={amountColumn} onChange={(e) => setAmountColumn(e.target.value)}>{headers.map((h) => <option key={h}>{h}</option>)}</select></label><label className="text-sm">Type column<select className={controlClass} value={typeColumn} onChange={(e) => setTypeColumn(e.target.value)}>{headers.map((h) => <option key={h}>{h}</option>)}</select></label><label className="text-sm">Text for income<input className={controlClass} value={incomeText} onChange={(e) => setIncomeText(e.target.value)} /></label><label className="text-sm">Text for expense<input className={controlClass} value={expenseText} onChange={(e) => setExpenseText(e.target.value)} /></label></div>}
          </div>
          <div className="mt-5 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs"><thead><tr>{['Date', 'Description', 'Type', 'Amount'].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead><tbody>{normalizedPreview.map((row, index) => <tr key={index} className="border-t border-border"><td className="px-3 py-2">{row?.occurredAt ?? 'Invalid'}</td><td className="px-3 py-2">{row?.description ?? '-'}</td><td className="px-3 py-2">{row?.type ?? '-'}</td><td className="px-3 py-2">{row ? formatAmount(row.amount, currency) : '-'}</td></tr>)}</tbody></table>
          </div>
          <div className="mt-5 flex justify-between"><button type="button" className={secondaryButtonClass} onClick={() => setStep(1)}>Back</button><button type="button" className={primaryButtonClass} onClick={openReview} disabled={reviewLoading}>{reviewLoading ? 'Checking...' : 'Review import'}</button></div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-4">
          {result ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><p className="font-semibold text-emerald-800">Imported {result.imported}, skipped {result.skipped}</p><div className="mt-4 flex gap-2"><Link to="/transactions" className={primaryButtonClass}>View transactions</Link><button type="button" className={secondaryButtonClass} onClick={() => { setStep(1); setFileName(''); setRows([]); setReviewRows([]); setResult(null) }}>Import another file</button></div></div> : <>
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3">
              <button type="button" className={secondaryButtonClass} onClick={() => setReviewRows((current) => current.map((row) => row.status === 'new' ? { ...row, include: true } : row))}>Select all new</button>
              <button type="button" className={secondaryButtonClass} onClick={() => setReviewRows((current) => current.map((row) => ({ ...row, include: false })))}>Deselect all</button>
              <select className={controlClass} value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1) }}><option value="all">All statuses</option><option value="new">New</option><option value="possible_duplicate">Possible duplicate</option><option value="duplicate">Duplicate</option><option value="invalid">Invalid</option></select>
              <button type="button" className={secondaryButtonClass} onClick={() => setReviewRows((current) => current.map((row) => row.include && row.status !== 'invalid' ? { ...row, categoryId: categories.find((c) => c.type === row.type)?.id } : row))}>Apply category to selected</button>
            </div>
            <p className="text-sm text-muted-foreground">{importCount} will be imported, {skippedCount} skipped</p>
            <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
              <table className="min-w-[900px] w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground"><tr><th className="px-3 py-3">Include</th><th>Date/time</th><th>Description</th><th>Amount</th><th>Type</th><th>Category</th><th>Status</th></tr></thead>
                <tbody>{paged.map((row) => <tr key={row.rowIndex} className="border-b border-border last:border-0"><td className="px-3 py-3"><input type="checkbox" checked={row.include} disabled={row.status === 'duplicate' || row.status === 'invalid'} onChange={(e) => updateReview(row.rowIndex, { include: e.target.checked })} /></td><td>{row.occurredAt ? new Date(row.occurredAt).toLocaleString() : '-'}</td><td>{row.description ?? '-'}</td><td className={row.type === 'income' ? 'text-income' : 'text-expense'}>{row.type === 'income' ? '+' : '-'}{formatAmount(row.amount, currency)}</td><td className="capitalize">{row.type}</td><td>{row.status === 'invalid' ? '-' : <select className="max-w-44 rounded-lg border border-border px-2 py-1" value={row.categoryId ?? ''} onChange={(e) => updateReview(row.rowIndex, { categoryId: e.target.value || undefined })}><option value="">No category</option>{categories.filter((c) => c.type === row.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</td><td><StatusChip row={row} /></td></tr>)}</tbody>
              </table>
            </div>
            {pageCount > 1 && <div className="flex justify-between"><button type="button" className={secondaryButtonClass} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span><button type="button" className={secondaryButtonClass} disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button></div>}
            <div className="flex justify-end"><button type="button" className={primaryButtonClass} onClick={commit}>Confirm import</button></div>
          </>}
        </section>
      )}
    </div>
  )
}

function StatusChip({ row }: { row: ReviewRow }) {
  const style = row.status === 'new' ? 'bg-emerald-50 text-emerald-700' : row.status === 'possible_duplicate' ? 'bg-amber-50 text-amber-700' : row.status === 'invalid' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'
  const label = row.status === 'possible_duplicate' ? 'Possible duplicate' : row.status === 'invalid' ? row.reason : row.status.charAt(0).toUpperCase() + row.status.slice(1)
  return <span className={`inline-flex rounded-full px-2 py-1 text-xs ${style}`}>{label}</span>
}
