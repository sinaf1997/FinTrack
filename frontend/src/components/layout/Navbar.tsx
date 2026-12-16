import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium ${
    isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:text-white'
  }`

interface NavbarProps {
  onQuickAdd: () => void
}

export default function Navbar({ onQuickAdd }: NavbarProps) {
  const { user, logout } = useAuth()

  return (
    <header className="bg-sidebar text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-lg font-semibold tracking-tight">FinTrack</span>
          <nav className="flex flex-wrap items-center gap-1">
            <NavLink to="/" end className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/transactions" className={linkClass}>
              Transactions
            </NavLink>
            <NavLink to="/categories" className={linkClass}>
              Categories
            </NavLink>
            <NavLink to="/profile" className={linkClass}>
              Profile
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onQuickAdd}
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            + Quick Add
          </button>
          <span className="hidden text-sm text-slate-300 sm:inline">{user?.name}</span>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-medium hover:bg-white/20"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  )
}