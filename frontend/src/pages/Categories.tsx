import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  createCategory,
  listCategories,
  removeCategory,
  renameCategory,
} from '../api/categories'
import { getErrorMessage } from '../api/client'
import { controlClass, primaryButtonClass } from '../components/FormField'
import type { Category, TransactionType } from '../types/transaction'

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState<TransactionType>('expense')
  const [adding, setAdding] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const load = useCallback(async () => {
    try {
      setCategories(await listCategories())
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!newName.trim()) {
      setError('Category name is required')
      return
    }

    setAdding(true)
    try {
      await createCategory({ name: newName.trim(), type: newType })
      setNewName('')
      await load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  const startEdit = (category: Category) => {
    setEditingId(category.id)
    setEditName(category.name)
    setError('')
  }

  const saveEdit = async (id: string) => {
    if (!editName.trim()) {
      setError('Category name is required')
      return
    }
    try {
      await renameCategory(id, editName.trim())
      setEditingId(null)
      setError('')
      await load()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const handleDelete = async (category: Category) => {
    if (
      !window.confirm(
        `Delete "${category.name}"? Its transactions will be kept but become uncategorized.`,
      )
    ) {
      return
    }
    try {
      await removeCategory(category.id)
      setError('')
      await load()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const renderSection = (title: string, type: TransactionType) => (
    <section className="space-y-3 rounded-card border border-border bg-card p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-sidebar">{title}</h2>
      <ul className="divide-y divide-border">
        {categories
          .filter((category) => category.type === type)
          .map((category) => (
            <li key={category.id} className="flex items-center justify-between gap-3 py-2.5">
              {editingId === category.id ? (
                <>
                  <input
                    autoFocus
                    aria-label="Category name"
                    maxLength={50}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEdit(category.id)
                      if (e.key === 'Escape') setEditingId(null)
                    }}
                    className={controlClass}
                  />
                  <div className="flex shrink-0 gap-3 text-sm">
                    <button
                      type="button"
                      onClick={() => saveEdit(category.id)}
                      className="font-medium text-primary hover:text-primary-hover"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{category.name}</span>
                    {category.isDefault && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        Default
                      </span>
                    )}
                  </div>
                  {!category.isDefault && (
                    <div className="flex shrink-0 gap-3 text-sm">
                      <button
                        type="button"
                        onClick={() => startEdit(category)}
                        className="font-medium text-primary hover:text-primary-hover"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(category)}
                        className="font-medium text-expense hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
      </ul>
    </section>
  )

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-sidebar">Categories</h1>

      <form
        onSubmit={handleAdd}
        noValidate
        className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-card p-5 shadow-sm"
      >
        <div className="min-w-48 flex-1 space-y-1.5">
          <label htmlFor="cat-name" className="text-sm font-medium">
            New category
          </label>
          <input
            id="cat-name"
            maxLength={50}
            placeholder="e.g. Gym"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className={controlClass}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cat-type" className="text-sm font-medium">
            Type
          </label>
          <select
            id="cat-type"
            value={newType}
            onChange={(e) => setNewType(e.target.value as TransactionType)}
            className={controlClass}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </div>
        <button type="submit" disabled={adding} className={primaryButtonClass}>
          {adding ? 'Adding...' : 'Add category'}
        </button>
      </form>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-expense">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {renderSection('Expense categories', 'expense')}
          {renderSection('Income categories', 'income')}
        </div>
      )}
    </div>
  )
}