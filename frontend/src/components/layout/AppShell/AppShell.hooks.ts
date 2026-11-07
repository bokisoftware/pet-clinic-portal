import { useState } from 'react';
import { useNavigate } from 'react-router';
import { errorMessage } from '../../../api/problems';
import { type StaffRole } from '../../../api/generated';
import { useAuth } from '../../../auth/useAuth';
import { homeFor, loginFor } from '../../../auth/store';

export function useAccountActions(beforeLeaving: () => void) {
  const { user, logout, switchRole } = useAuth();
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const otherRole = user?.roles.find((role): role is StaffRole => role !== user.role && role !== 'owner');

  async function onLogout() {
    beforeLeaving();
    const target = user ? loginFor(user.role, user.clinicSlug) : '/';
    await logout();
    void navigate(target, { replace: true });
  }

  async function onSwitch(role: StaffRole) {
    beforeLeaving();
    setSwitching(true);
    setSwitchError(null);
    try {
      const me = await switchRole(role);
      void navigate(homeFor(me), { replace: true });
    } catch (error) {
      setSwitchError(
        errorMessage(
          error,
          role === 'admin' ? 'Could not open the admin console.' : 'Could not open the clinic portal.',
        ),
      );
    } finally {
      setSwitching(false);
    }
  }

  return {
    userName: user?.displayName,
    otherRole,
    switching,
    switchError,
    clearSwitchError: () => setSwitchError(null),
    onLogout,
    onSwitch,
  };
}
