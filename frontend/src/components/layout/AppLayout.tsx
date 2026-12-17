import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import QuickAddExpense from '../QuickAddExpense'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function AppLayout() {
  const location = useLocation()
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('sidebarCollapsed') === 'true',
  )
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem('sidebarCollapsed', String(sidebarCollapsed))
  }, [sidebarCollapsed])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [mobileOpen])

  const openQuickAdd = useCallback(() => setQuickAddOpen(true), [])

  const toggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setSidebarCollapsed((collapsed) => !collapsed)
    } else {
      setMobileOpen((open) => !open)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="flex min-h-screen">
        <Sidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          onToggleCollapsed={() => setSidebarCollapsed((collapsed) => !collapsed)}
        />
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          />
        )}
        <div className="min-w-0 flex-1">
          <Topbar onToggleSidebar={toggleSidebar} refreshKey={refreshKey} />
          <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
            <Outlet context={{ refreshKey, openQuickAdd }} />
            <footer className="mt-8 flex flex-col gap-2 border-t border-border py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <span>Made for a healthier financial future.</span>
              <span className="inline-flex items-center gap-2">
                <i className="size-2 rounded-full bg-primary" />
                Your finances, in your control
              </span>
            </footer>
          </main>
        </div>
      </div>
      {quickAddOpen && (
        <QuickAddExpense
          onClose={() => setQuickAddOpen(false)}
          onSaved={() => {
            setRefreshKey((key) => key + 1)
            setQuickAddOpen(false)
          }}
        />
      )}
    </div>
  )
}
