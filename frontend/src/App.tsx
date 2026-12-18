import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { AuthProvider } from './context/AuthContext'
import Assistant from './pages/Assistant'
import Budgets from './pages/Budgets'
import Categories from './pages/Categories'
import ComingSoon from './pages/ComingSoon'
import ForgotPassword from './pages/ForgotPassword'
import Login from './pages/Login'
import Overview from './pages/Overview'
import Profile from './pages/Profile'
import Register from './pages/Register'
import ResetPassword from './pages/ResetPassword'
import Savings from './pages/Savings'
import Transactions from './pages/Transactions'
import Reports from './pages/Reports'
import ImportTransactions from './pages/ImportTransactions'
import { ProtectedRoute, PublicRoute } from './routes/ProtectedRoute'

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
              <Route path="/" element={<Overview />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/budgets" element={<Budgets />} />
              <Route path="/savings" element={<Savings />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/import" element={<ImportTransactions />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/help" element={<ComingSoon title="Help & resources" />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App