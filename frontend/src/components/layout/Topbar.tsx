import {
  Bell,
  ChevronRight,
  Menu,
  PanelLeft,
  Search,
  Settings,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getBudgets } from '../../api/budgets'
import { useAuth } from '../../context/AuthContext'
import type { Budget } from '../../types/budget'
import { currentMonthValue } from '../MonthPicker'
import { formatAmount } from '../../utils/format'

const pageNames: Record<string, string> = {
  '/': 'Overview',
  '/transactions': 'Transactions',
  '/categories': 'Categories',
  '/budgets': 'Budgets',
  '/savings': 'Savings goals',
  '/reports': 'Reports',
  '/import': 'Import transactions',
  '/assistant': 'AI Assistant',
  '/profile': 'Settings',
  '/help': 'Help & resources',
}

interface TopbarProps {
  onToggleSidebar: () => void
  refreshKey: number
}

export default function Topbar({ onToggleSidebar, refreshKey }: TopbarProps) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [openPopover, setOpenPopover] = useState<'notifications' | 'account' | null>(null)
  const [budgetAlerts, setBudgetAlerts] = useState<Budget[]>([])
  const searchRef = useRef<HTMLInputElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const initials = user?.name.trim().charAt(0).toUpperCase() || 'U'
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  const pageName = pageNames[location.pathname] ?? 'Overview'

  useEffect(() => {
    let active = true
    getBudgets(currentMonthValue())
      .then(({ items }) => {
        if (active) setBudgetAlerts(items.filter((budget) => budget.status !== 'ok'))
      })
      .catch(() => {
        if (active) setBudgetAlerts([])
      })
    return () => { active = false }
  }, [refreshKey])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMobileSearchOpen(true)
        requestAnimationFrame(() => searchRef.current?.focus())
      }
      if (event.key === 'Escape') {
        setOpenPopover(null)
        setMobileSearchOpen(false)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setOpenPopover(null)
      }
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [])

  useEffect(() => {
    setOpenPopover(null)
    setMobileSearchOpen(false)
  }, [location.pathname])

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const search = query.trim()
    if (!search) return
    navigate(`/transactions?search=${encodeURIComponent(search)}`)
    setMobileSearchOpen(false)
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-border bg-card">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <PanelLeft size={18} className="hidden lg:block" />
            <Menu size={18} className="lg:hidden" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <span className="hidden text-muted-foreground sm:inline">Workspace</span>
            <ChevronRight size={14} className="hidden text-muted-foreground sm:block" />
            <span className="truncate font-semibold text-foreground">{pageName}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <form
            onSubmit={submitSearch}
            className={`${
              mobileSearchOpen ? 'absolute inset-x-3 top-2 z-10 flex' : 'hidden'
            } sm:static sm:flex`}
          >
            <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-transparent bg-background px-2.5 text-muted-foreground focus-within:border-border sm:w-56">
              <Search size={16} className="shrink-0" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search anything..."
                aria-label="Search anything"
                className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
              <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 text-[9px] text-muted-foreground sm:inline">
                {isMac ? '⌘ K' : 'Ctrl K'}
              </kbd>
              {mobileSearchOpen && (
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setMobileSearchOpen(false)}
                  className="sm:hidden"
                >
                  <X size={15} />
                </button>
              )}
            </label>
          </form>

          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen(true)
              requestAnimationFrame(() => searchRef.current?.focus())
            }}
            aria-label="Open search"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted sm:hidden"
          >
            <Search size={18} />
          </button>

          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'notifications' ? null : 'notifications')}
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted"
            >
              <Bell size={18} />
              {budgetAlerts.length > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-primary" />}
            </button>
            {openPopover === 'notifications' && (
              <div className="absolute right-0 top-12 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-4 text-sm shadow-lg">
                <p className="font-semibold text-foreground">Notifications</p>
                {budgetAlerts.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No notifications yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-border">
                    {budgetAlerts.map((budget) => (
                      <li key={budget.id} className={`py-2 text-xs ${budget.status === 'exceeded' ? 'text-expense' : 'text-amber-700'}`}>
                        {budget.status === 'exceeded'
                          ? `${budget.categoryName} is over budget by ${formatAmount(Math.abs(budget.remaining), user?.currency ?? 'ETB')}`
                          : `${budget.categoryName} is at ${budget.percent}% of its budget`}
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null)
                    navigate('/budgets')
                  }}
                  className="mt-3 text-xs font-semibold text-primary hover:underline"
                >
                  View budgets
                </button>
              </div>
            )}
          </div>

          <span className="hidden h-6 w-px bg-border sm:block" />
          <div className="relative" ref={openPopover === 'account' ? popoverRef : undefined}>
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'account' ? null : 'account')}
              aria-label="Account menu"
              className="flex size-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800 hover:ring-2 hover:ring-primary/20"
            >
              {initials}
            </button>
            {openPopover === 'account' && (
              <div className="absolute right-0 top-12 w-56 rounded-xl border border-border bg-card p-2 shadow-lg">
                <div className="border-b border-border px-3 py-2">
                  <p className="truncate text-sm font-semibold text-foreground">{user?.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null)
                    navigate('/profile')
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                >
                  <Settings size={15} /> Settings
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-expense hover:bg-red-50"
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
