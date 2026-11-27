import { useCallback, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { errorMessage } from '../../../api/problems';
import { type Clinic, type Portal, type StaffRole } from '../../../api/generated';
import { useAuth } from '../../../auth/useAuth';
import { homeFor, loginFor } from '../../../auth/store';
import { FOOTER_PAGES, NAV_COLLAPSED_KEY } from './AppShell.constants';
import type { ShowMenu } from './GuideRunner/GuideRunner.types';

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

export function useTourMenu(phone: boolean, menuOpen: boolean, closeMenu: () => void) {
  const [wanted, setWanted] = useState(false);
  const wantedNow = useRef(false);
  const moving = useRef<(() => void) | null>(null);

  const settled = useCallback(() => {
    moving.current?.();
    moving.current = null;
  }, []);

  const entered = useCallback(
    (paper: HTMLElement) => {
      const running = paper.getAnimations?.() ?? [];
      void Promise.allSettled(running.map((animation) => animation.finished)).then(settled);
    },
    [settled],
  );

  const show = useCallback<ShowMenu>(
    (open) =>
      new Promise<void>((resolve) => {
        settled();
        const openNow = menuOpen || wantedNow.current;
        wantedNow.current = open;
        setWanted(open);
        closeMenu();
        if (!phone || openNow === open) resolve();
        else moving.current = resolve;
      }),
    [phone, menuOpen, closeMenu, settled],
  );

  return { wanted, show, entered, exited: settled };
}

export function useNavCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(NAV_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  function toggle() {
    setCollapsed((was) => {
      try {
        window.localStorage.setItem(NAV_COLLAPSED_KEY, was ? '0' : '1');
      } catch {
        return !was;
      }
      return !was;
    });
  }

  return { collapsed, toggle };
}

export function useFooterClinic(portal: Portal, clinic: Clinic | undefined): Clinic | null {
  const { pathname } = useLocation();
  return clinic && portal === 'owner' && FOOTER_PAGES.test(pathname) ? clinic : null;
}
