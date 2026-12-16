import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Spinner from '../common/Spinner';
import { getSafeRedirectPath } from '../../utils/navigation';

export default function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const destination = getSafeRedirectPath(location.state?.from);

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner size="lg" label="Checking your session" />
      </div>
    );
  }

  if (isAuthenticated) return <Navigate to={destination} replace />;
  return <Outlet />;
}
