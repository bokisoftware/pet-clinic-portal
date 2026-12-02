import './ManagerGate.css';
import { Navigate, Outlet } from 'react-router';
import { homeFor } from '../../../auth/store';
import { useAuth } from '../../../auth/useAuth';
import { canRunCampaigns } from '../../../utils/campaigns';

export function ManagerGate() {
  const { user } = useAuth();
  if (!user) return null;
  if (!canRunCampaigns(user)) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}
