import { useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import QuickAddExpense from './components/QuickAddExpense'
import { AuthProvider } from './context/AuthContext'
import Categories from './pages/Categories'
import Dashboard from './pages/Dashboard'
import ForgotPassword from './pages/ForgotPassword'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Register from './pages/Register'
import ResetPassword from './pages/ResetPassword'
import Transactions from './pages/Transactions'
import { ProtectedRoute, PublicRoute } from './routes/ProtectedRoute'
import type { LayoutContext } from './types/transaction'

function AppLayout() {
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const context: LayoutContext = { refreshKey }

  return (
    <div className="min-h-screen">
      <Navbar onQuickAdd={() => setQuickAddOpen(true)} />
      <main className="mx-auto max-w-5xl p-4 sm:p-6">
        <Outlet context={context} />
      </main>
      {quickAddOpen && (
        <QuickAddExpense
          onClose={() => setQuickAddOpen(false)}
          onSaved={() => setRefreshKey((key) => key + 1)}
        />
      )}
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App