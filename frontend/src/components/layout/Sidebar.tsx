import {
  ArrowLeftRight,
  BarChart3,
  BrainCircuit,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  CircleHelp,
  LayoutGrid,
  Settings,
  Target,
  Wallet,
  X,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const mainLinks = [
  { label: 'Overview', to: '/', icon: LayoutGrid },
  { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Budgets', to: '/budgets', icon: Wallet },
  { label: 'Savings goals', to: '/savings', icon: Target },
  { label: 'Reports', to: '/reports', icon: BarChart3 },
  { label: 'AI Assistant', to: '/assistant', icon: BrainCircuit, isNew: true },
]

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onClose: () => void
  onToggleCollapsed: () => void
}

export default function Sidebar({
  collapsed,
  mobileOpen,
  onClose,
  onToggleCollapsed,
}: SidebarProps) {
  const { user } = useAuth()
  const location = useLocation()
  const initials = user?.name.trim().charAt(0).toUpperCase() || 'U'
  const accountType = user?.role === 'admin' ? 'Admin' : 'Personal account'

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary/15 text-primary'
        : 'text-slate-300 hover:bg-white/5 hover:text-white'
    }`

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 flex-col border-r border-white/5 bg-sidebar px-3 py-4 transition-all duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${
        collapsed ? 'lg:w-[72px]' : 'lg:w-64'
      } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      aria-label="Main sidebar"
    >
      <div className={`mb-8 flex h-10 items-center ${collapsed ? 'lg:justify-center' : 'gap-2 px-2'}`}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
          <ChartNoAxesColumnIncreasing size={19} strokeWidth={2.5} />
        </span>
        <span className={`text-xl font-bold tracking-tight text-white ${collapsed ? 'lg:hidden' : ''}`}>
          FinTrack<span className="text-primary">.</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="ml-auto rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      <p className={`mb-3 px-3 text-[10px] font-semibold tracking-[0.16em] text-slate-500 ${collapsed ? 'lg:hidden' : ''}`}>
        PERSONAL WORKSPACE
      </p>

      <nav className="space-y-1">
        {mainLinks.map(({ label, to, icon: Icon, isNew }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onClose}
            title={collapsed ? label : undefined}
            className={({ isActive }) => {
              const active =
                isActive ||
                (to === '/transactions' && ['/import', '/categories'].includes(location.pathname)) ||
                (to === '/reports' && location.pathname === '/reports')
              return `${linkClass({ isActive: active })} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`
            }}
          >
            <Icon size={18} className="shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>{label}</span>
            {isNew && (
              <span className={`ml-auto rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-slate-400 ${collapsed ? 'lg:hidden' : ''}`}>
                NEW
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto">
        <div className={`mb-5 rounded-xl border border-white/10 bg-white/[0.03] p-3 ${collapsed ? 'lg:hidden' : ''}`}>
          <BrainCircuit size={19} className="mb-3 text-primary" />
          <p className="text-xs font-semibold text-white">A little smarter, every day.</p>
          <p className="mt-2 text-[11px] leading-5 text-slate-400">
            Get a fresh perspective on your money with FinTrack AI.
          </p>
          <NavLink
            to="/assistant"
            onClick={onClose}
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-emerald-300"
          >
            Meet your assistant <ChevronRight size={13} />
          </NavLink>
        </div>

        <div className="mb-3 space-y-1">
          <NavLink
            to="/profile"
            onClick={onClose}
            title={collapsed ? 'Settings' : undefined}
            className={({ isActive }) => `${linkClass({ isActive })} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
          >
            <Settings size={18} className="shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Settings</span>
          </NavLink>
          <NavLink
            to="/help"
            onClick={onClose}
            title={collapsed ? 'Help & resources' : undefined}
            className={({ isActive }) => `${linkClass({ isActive })} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
          >
            <CircleHelp size={18} className="shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Help &amp; resources</span>
            <ChevronRight size={13} className={`ml-auto ${collapsed ? 'lg:hidden' : ''}`} />
          </NavLink>
        </div>

        <div className="border-t border-white/10 pt-3">
          <div className={`flex items-center gap-2 rounded-lg px-1 py-2 ${collapsed ? 'lg:justify-center' : ''}`}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
              {initials}
            </span>
            <div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
              <p className="mt-0.5 text-[10px] text-slate-400">{accountType}</p>
            </div>
            <NavLink
              to="/profile"
              onClick={onClose}
              aria-label="Account settings"
              title={collapsed ? 'Account settings' : undefined}
              className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <Settings size={15} />
            </NavLink>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute -right-3 top-7 hidden size-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm hover:text-foreground lg:flex"
      >
        <ChevronRight size={14} className={collapsed ? '' : 'rotate-180'} />
      </button>
    </aside>
  )
}
