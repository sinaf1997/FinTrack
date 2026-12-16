import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading...</div>;
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export function PublicRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading...</div>;
  }
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

export default ProtectedRoute;
