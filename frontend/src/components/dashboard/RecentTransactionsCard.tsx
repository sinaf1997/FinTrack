import { MoreHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { removeTransaction } from '../../api/transactions'
import type { Transaction } from '../../types/transaction'
import { formatAmount, formatDateParts } from '../../utils/format'
import TransactionFormModal from '../TransactionFormModal'
import CategoryIcon from '../CategoryIcon'

interface RecentTransactionsCardProps {
  items: Transaction[]
  currency: string
  loading: boolean
  onChanged: () => void
  openQuickAdd: () => void
}

export default function RecentTransactionsCard({
  items,
  currency,
  loading,
  onChanged,
  openQuickAdd,
}: RecentTransactionsCardProps) {
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!openMenuId) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpenMenuId(null)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [openMenuId])

  const deleteItem = async (transaction: Transaction) => {
    setOpenMenuId(null)
    if (!window.confirm('Delete this transaction? This cannot be undone.')) return
    setError('')
    try {
      await removeTransaction(transaction.id)
      onChanged()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  const menu = (transaction: Transaction) => (
    <div className="relative" ref={openMenuId === transaction.id ? menuRef : null}>
      <button
        type="button"
        aria-label={`More actions for ${transaction.description ?? transaction.source ?? 'transaction'}`}
        aria-expanded={openMenuId === transaction.id}
        onClick={() => setOpenMenuId((current) => current === transaction.id ? null : transaction.id)}
        className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <MoreHorizontal size={18} />
      </button>
      {openMenuId === transaction.id && (
        <div className="absolute right-0 top-full z-20 mt-1 min-w-32 rounded-xl border border-border bg-card p-1 shadow-lg">
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null)
              setEditing(transaction)
            }}
            className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => void deleteItem(transaction)}
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-expense hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  )

  const amount = (transaction: Transaction) => (
    <span className={`whitespace-nowrap text-sm font-semibold ${transaction.type === 'income' ? 'text-income' : 'text-expense'}`}>
      {transaction.type === 'income' ? '+' : '-'}
      {formatAmount(transaction.amount, currency, { fixedDecimals: true })}
    </span>
  )

  const dateParts = (transaction: Transaction) => formatDateParts(transaction.occurredAt)

  return (
    <>
      <article className="flex h-full min-h-[420px] flex-col overflow-visible rounded-2xl border border-border bg-card shadow-sm">
        <header className="flex items-start justify-between gap-3 p-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">Recent transactions</h2>
            <p className="mt-1 text-xs text-muted-foreground">Your latest money moves, all in one place.</p>
          </div>
          <Link to="/transactions" className="whitespace-nowrap pt-1 text-sm font-semibold text-primary hover:text-primary-hover">
            View all →
          </Link>
        </header>

        {error && <p role="alert" className="mx-5 mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{error}</p>}

        {loading ? (
          <div className="flex-1 px-5 pb-4" aria-label="Loading transactions">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex h-[66px] animate-pulse items-center gap-3 border-t border-border">
                <span className="size-10 rounded-xl bg-slate-100" />
                <span className="flex-1 space-y-2"><i className="block h-3 w-1/3 rounded bg-slate-100" /><i className="block h-2.5 w-1/4 rounded bg-slate-100" /></span>
                <span className="h-3 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-5 pb-6 text-center">
            <p className="text-sm text-muted-foreground">No transactions yet.</p>
            <button type="button" onClick={openQuickAdd} className="mt-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-primary hover:bg-emerald-100">
              Add your first transaction
            </button>
          </div>
        ) : (
          <>
            <div className="hidden flex-1 md:block">
              <table className="w-full table-fixed text-left">
                <thead className="bg-slate-50 text-[10px] font-semibold tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-[36%] px-5 py-3">TRANSACTION</th>
                    <th className="w-[20%] px-3 py-3">CATEGORY</th>
                    <th className="w-[22%] px-3 py-3">DATE &amp; TIME</th>
                    <th className="px-3 py-3 text-right">AMOUNT</th>
                    <th className="w-12 py-3 pr-4" />
                  </tr>
                </thead>
                <tbody>
                  {items.slice(0, 5).map((transaction) => {
                    const date = dateParts(transaction)
                    return (
                      <tr key={transaction.id} className="h-[66px] border-b border-border last:border-0">
                        <td className="px-5 py-2">
                          <div className="flex min-w-0 items-center gap-3">
                            <CategoryIcon name={transaction.categoryName} type={transaction.type} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground">{transaction.description ?? transaction.source ?? 'Transaction'}</p>
                              {(transaction.paymentMethod || transaction.account) && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{transaction.paymentMethod ?? transaction.account}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2"><span className="inline-block max-w-full truncate rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">{transaction.categoryName ?? '-'}</span></td>
                        <td className="px-3 py-2"><p className="text-xs text-foreground">{date.date}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{date.time}</p></td>
                        <td className="px-3 py-2 text-right">{amount(transaction)}</td>
                        <td className="py-2 pr-4">{menu(transaction)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {items.slice(0, 5).map((transaction) => {
                const date = dateParts(transaction)
                return (
                  <li key={transaction.id} className="flex items-center gap-3 px-4 py-3">
                    <CategoryIcon name={transaction.categoryName} type={transaction.type} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{transaction.description ?? transaction.source ?? 'Transaction'}</p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">{transaction.categoryName ?? '-'} · {date.date} {date.time}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {amount(transaction)}
                      {menu(transaction)}
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </article>
      {editing && (
        <TransactionFormModal
          transaction={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onChanged()
          }}
        />
      )}
    </>
  )
}
