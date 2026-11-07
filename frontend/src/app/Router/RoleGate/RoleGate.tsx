import './RoleGate.css';
import { useEffect } from 'react';
import { Navigate, Outlet, useParams } from 'react-router';
import { homeFor, loginFor } from '../../../auth/store';
import { useAuth } from '../../../auth/useAuth';
import { LoadingState } from '../../../components/ui/LoadingState';
import { isOtherClinic, roleToSwitchTo } from './RoleGate.helpers';
import type { Props } from './RoleGate.types';

export function RoleGate({ role }: Props) {
  const { status, user, logout, switchRole } = useAuth();
  const { clinicSlug } = useParams();
  const signedIn = status === 'authenticated';
  const slugMismatch = signedIn && isOtherClinic(user, role, clinicSlug);
  const staffRole = signedIn ? roleToSwitchTo(user, role) : null;
  const switching = staffRole !== null;

  useEffect(() => {
    if (slugMismatch) void logout();
  }, [slugMismatch, logout]);

  useEffect(() => {
    if (staffRole) void switchRole(staffRole).catch(() => logout());
  }, [staffRole, switchRole, logout]);

  if (status === 'loading' || slugMismatch || switching) {
    return (
      <div className="role-gate">
        <LoadingState label="Checking your session" />
      </div>
    );
  }
  if (status === 'anonymous' || user === null) {
    return <Navigate to={loginFor(role, clinicSlug ?? null)} replace />;
  }
  if (user.role !== role) {
    return <Navigate to={homeFor(user)} replace />;
  }
  return <Outlet />;
}
