import './RoleGate.css';
import { useEffect } from 'react';
import { Navigate, Outlet, useParams } from 'react-router';
import { homeFor, loginFor } from '../../../auth/store';
import { useAuth } from '../../../auth/useAuth';
import type { Role } from '../../../api/generated/portal';
import { LoadingState } from '../../../components/LoadingState';

type Props = { role: Role };

export function RoleGate({ role }: Props) {
  const { status, user, logout, switchRole } = useAuth();
  const { clinicSlug } = useParams();
  const slugMismatch =
    status === 'authenticated' &&
    user !== null &&
    role === 'owner' &&
    clinicSlug !== undefined &&
    user.clinicSlug !== clinicSlug;

  const staffRole = role === 'owner' ? null : role;
  const switching =
    status === 'authenticated' &&
    user !== null &&
    staffRole !== null &&
    user.role !== staffRole &&
    user.roles.includes(staffRole);

  useEffect(() => {
    if (slugMismatch) void logout();
  }, [slugMismatch, logout]);

  useEffect(() => {
    if (switching && staffRole) void switchRole(staffRole).catch(() => logout());
  }, [switching, staffRole, switchRole, logout]);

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
