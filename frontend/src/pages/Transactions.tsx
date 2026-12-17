import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { listCategories } from '../api/categories'
import { getErrorMessage } from '../api/client'
import { listTransactions, removeTransaction } from '../api/transactions'
import { controlClass, primaryButtonClass, secondaryButtonClass } from '../components/FormField'
import TransactionFormModal from '../components/TransactionFormModal'
import { useAuth } from '../context/AuthContext'
import type {
  Category,
  LayoutContext,
  PaginatedTransactions,
  Transaction,
  TransactionType,
} from '../types/transaction'
import { endOfDayISO, formatDateTime, formatMoney, startOfDayISO } from '../utils/format'

const LIMIT = 20

type TypeFilter = TransactionType | ''

type ModalState = { transaction?: Transaction; defaultType?: TransactionType } | null

export default function Transactions() {
  const { user } = useAuth()
  const { refreshKey } = useOutletContext<LayoutContext>()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlSearch = searchParams.get('search') ?? ''
  const urlType = (searchParams.get('type') as TypeFilter) || ''
  const urlCategoryId = searchParams.get('categoryId') ?? ''
  const urlFrom = searchParams.get('from') ?? ''
  const urlTo = searchParams.get('to') ?? ''
  const currency = user?.currency ?? 'ETB'

  const [categories, setCategories] = useState<Category[]>([])
  const [type, setType] = useState<TypeFilter>(urlType)
  const [categoryId, setCategoryId] = useState(urlCategoryId)
  const [from, setFrom] = useState(urlFrom)
  const [to, setTo] = useState(urlTo)
  const [searchInput, setSearchInput] = useState(urlSearch)
  const [search, setSearch] = useState(urlSearch)
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)

  const [data, setData] = useState<PaginatedTransactions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState<ModalState>(null)

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    setSearchInput(urlSearch)
    setSearch(urlSearch)
    setType(urlType)
    setCategoryId(urlCategoryId)
    setFrom(urlFrom)
    setTo(urlTo)
    setPage(1)
  }, [urlSearch, urlType, urlCategoryId, urlFrom, urlTo])

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = searchInput.trim()
      setSearch(nextSearch)
      setPage(1)
      if (nextSearch !== urlSearch) {
        setSearchParams((current) => {
          if (nextSearch) current.set('search', nextSearch)
          else current.delete('search')
          return current
        }, { replace: true })
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput, setSearchParams, urlSearch])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    listTransactions({
      type: type || undefined,
      categoryId: categoryId || undefined,
      from: from ? startOfDayISO(from) : undefined,
      to: to ? endOfDayISO(to) : undefined,
      search: search || undefined,
      page,
      limit: LIMIT,
    })
      .then((result) => {
        if (!cancelled) setData(result)
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [type, categoryId, from, to, search, page, refreshKey, reloadKey])

  const changeType = (next: TypeFilter) => {
    setType(next)
    setCategoryId('')
    setPage(1)
  }

  const handleDelete = async (transaction: Transaction) => {
    if (!window.confirm('Delete this transaction? This cannot be undone.')) return
    try {
      await removeTransaction(transaction.id)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const categoryOptions = type ? categories.filter((c) => c.type === type) : categories
  const items = data?.items ?? []
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / LIMIT))
  const income = data?.totals.income ?? 0
  const expense = data?.totals.expense ?? 0
  const net = income - expense

  const amountCell = (transaction: Transaction) => (
    <span
      className={`font-semibold ${transaction.type === 'income' ? 'text-income' : 'text-expense'}`}
    >
      {transaction.type === 'income' ? '+' : '-'}
      {formatMoney(transaction.amount, currency)}
    </span>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-sidebar">Transactions</h1>
        <div className="flex gap-2">
          <Link
            to="/import"
            className={`${secondaryButtonClass} inline-flex items-center`}
          >
            Import CSV
          </Link>
          <Link
            to="/categories"
            className={`${secondaryButtonClass} inline-flex items-center`}
          >
            Manage categories
          </Link>
          <button
            type="button"
            onClick={() => setModal({ defaultType: 'income' })}
            className={secondaryButtonClass}
          >
            + Add Income
          </button>
          <button
            type="button"
            onClick={() => setModal({ defaultType: 'expense' })}
            className={primaryButtonClass}
          >
            + Add Expense
          </button>
        </div>
      </div>

      <section className="space-y-3 rounded-card border border-border bg-card p-4 shadow-sm">
        <div className="inline-grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
          {([
            ['', 'All'],
            ['income', 'Income'],
            ['expense', 'Expense'],
          ] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => changeType(value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                type === value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value)
              setPage(1)
            }}
            className={controlClass}
          >
            <option value="">All categories</option>
            {categoryOptions.map((category) => (
              <option key={category.id} value={category.id}>
                {type ? category.name : `${category.name} · ${category.type}`}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="From date"
            value={from}
            max={to || undefined}
            onChange={(e) => {
              setFrom(e.target.value)
              setPage(1)
            }}
            className={controlClass}
          />
          <input
            type="date"
            aria-label="To date"
            value={to}
            min={from || undefined}
            onChange={(e) => {
              setTo(e.target.value)
              setPage(1)
            }}
            className={controlClass}
          />
          <input
            type="search"
            aria-label="Search"
            placeholder="Search description, notes, source"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className={controlClass}
          />
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Total income</p>
          <p className="text-xl font-semibold text-income">{formatMoney(income, currency)}</p>
        </div>
        <div className="rounded-card border border-border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Total expenses</p>
          <p className="text-xl font-semibold text-expense">{formatMoney(expense, currency)}</p>
        </div>
        <div className="rounded-card border border-border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Net</p>
          <p className={`text-xl font-semibold ${net < 0 ? 'text-expense' : 'text-foreground'}`}>
            {formatMoney(net, currency)}
          </p>
        </div>
      </section>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{error}</p>}

      <section className="rounded-card border border-border bg-card shadow-sm">
        {loading && !data ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Loading...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {loading ? 'Loading...' : 'No transactions found.'}
          </p>
        ) : (
          <>
            <div className={`hidden overflow-x-auto md:block ${loading ? 'opacity-60' : ''}`}>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Payment</th>
                    <th className="px-4 py-3 text-right font-medium">Amount</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((transaction) => (
                    <tr key={transaction.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDateTime(transaction.occurredAt)}
                      </td>
                      <td className="px-4 py-3">
                        {transaction.description ?? transaction.source ?? '-'}
                      </td>
                      <td className="px-4 py-3">{transaction.categoryName ?? '-'}</td>
                      <td className="px-4 py-3">{transaction.paymentMethod ?? '-'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {amountCell(transaction)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setModal({ transaction })}
                          className="mr-3 font-medium text-primary hover:text-primary-hover"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(transaction)}
                          className="font-medium text-expense hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className={`divide-y divide-border md:hidden ${loading ? 'opacity-60' : ''}`}>
              {items.map((transaction) => (
                <li key={transaction.id} className="space-y-1 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">
                      {transaction.description ?? transaction.source ?? 'No description'}
                    </p>
                    {amountCell(transaction)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(transaction.occurredAt)}
                    {transaction.categoryName ? ` · ${transaction.categoryName}` : ''}
                    {transaction.paymentMethod ? ` · ${transaction.paymentMethod}` : ''}
                  </p>
                  <div className="flex gap-4 pt-1 text-sm">
                    <button
                      type="button"
                      onClick={() => setModal({ transaction })}
                      className="font-medium text-primary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(transaction)}
                      className="font-medium text-expense"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {data && data.total > 0 && (
        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className={`${secondaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Previous
          </button>
          <span className="text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className={`${secondaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Next
          </button>
        </div>
      )}

      {modal && (
        <TransactionFormModal
          transaction={modal.transaction}
          defaultType={modal.defaultType}
          onClose={() => setModal(null)}
          onSaved={() => setReloadKey((key) => key + 1)}
        />
      )}
    </div>
  )
}