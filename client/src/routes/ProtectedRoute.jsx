import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ workspace = true }) {
  const { user, loading, membership, memberships } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (workspace && !membership) return <Navigate to={memberships.length ? '/workspaces' : '/join'} replace />;
  return <Outlet />;
}
