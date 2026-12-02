import './DemoBanner.css';
import { useEffect, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SwapIcon from '@mui/icons-material/SwapHorizOutlined';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import GuideIcon from '@mui/icons-material/ExploreOutlined';
import clsx from 'clsx';
import { useLocation, useNavigate } from 'react-router';
import { homeFor } from '../../../../auth/store';
import { useAuth } from '../../../../auth/useAuth';
import { markRoute } from '../../../../lib/scenarios';
import { GuidePanel } from './GuidePanel';
import { usePhone } from '../../../../hooks/usePhone';
import type { DemoRole } from '../../../../api/generated';
import { RoleMenu } from './RoleMenu';
import type { DemoSession } from '../../../../api/generated';
import { type RefObject } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { aiFallbackUsed, subscribeAiFallback } from '../../../../lib/aiFallback';

const SESSION_REFRESH_MS = 60 * 1000;

export const ROLE_OPTIONS: RoleOption[] = [
  { role: 'vet', label: 'Vet', portal: 'Clinic portal' },
  { role: 'owner', label: 'Pet owner', portal: 'Pet owner portal' },
  { role: 'admin', label: 'Admin', portal: 'Admin console' },
];

function roleLabel(role: DemoRole): string {
  return ROLE_OPTIONS.find((option) => option.role === role)?.label ?? role;
}

const AI_LEFT_SHOWN_FROM = 5;

function aiLabel(session: DemoSession | undefined): string | null {
  if (!session) return null;
  if (!session.aiExhausted && session.aiCallsLeft > AI_LEFT_SHOWN_FROM) return null;
  return session.aiExhausted ? 'AI used up' : `${session.aiCallsLeft} AI requests left`;
}

function useDemoSession(demo: boolean) {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      subscribeAiFallback(() => {
        if (aiFallbackUsed()) void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
      }),
    [queryClient],
  );
  return useQuery({ ...getDemoSessionOptions(), enabled: demo, refetchInterval: SESSION_REFRESH_MS });
}

function usePublishedHeight(root: RefObject<HTMLElement | null>, shown: boolean) {
  useEffect(() => {
    const element = root.current;
    const style = document.documentElement.style;
    if (!element) return;
    const publish = () => style.setProperty('--demo-banner-height', `${element.offsetHeight}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      style.removeProperty('--demo-banner-height');
    };
  }, [root, shown]);
}

export type RoleOption = { role: DemoRole; label: string; portal: string };

export type Props = { inBar?: boolean };

export function DemoBanner({ inBar = false }: Props) {
  const { user, switchDemo } = useAuth();
  const navigate = useNavigate();
  const demo = user?.demo === true;
  const session = useDemoSession(demo);
  const [switching, setSwitching] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);
  const [guide, setGuide] = useState(false);
  const [roles, setRoles] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const phone = usePhone();
  const root = useRef<HTMLElement | null>(null);
  usePublishedHeight(root, demo && !inBar);

  useEffect(() => {
    if (user?.demo) markRoute(pathname);
  }, [pathname, user?.demo, user?.role]);

  if (!user?.demo) return null;

  const current: DemoRole = user.role;
  const ai = switchFailed ? 'Switching failed. Try again.' : aiLabel(session.data);

  async function onSwitch(target: DemoRole) {
    setRoles(null);
    if (target === current) return;
    setSwitching(true);
    setSwitchFailed(false);
    try {
      const me = await switchDemo(target);
      void navigate(homeFor(me), { replace: true });
    } catch {
      setSwitchFailed(true);
    } finally {
      setSwitching(false);
    }
  }

  return (
    <Stack
      component="aside"
      ref={root}
      direction="row"
      className={clsx('demo-banner', inBar && 'in-bar')}
      data-testid="demo-banner"
      aria-label="Demo"
    >
      {!inBar && (
        <Typography variant="body2" className="line">
          <span className="headline">Demo</span>
          {ai && (
            <span className="ai" data-testid="demo-ai-left">
              {' · '}
              {ai}
            </span>
          )}
        </Typography>
      )}
      <Stack direction="row" className="actions">
        {inBar ? (
          <IconButton
            size="small"
            aria-label="Guide"
            aria-haspopup="dialog"
            onClick={() => setGuide(true)}
            data-testid="demo-guide-button"
          >
            <GuideIcon fontSize="small" />
          </IconButton>
        ) : (
          <Button
            size="small"
            startIcon={<GuideIcon />}
            onClick={() => setGuide(true)}
            aria-haspopup="dialog"
            data-testid="demo-guide-button"
          >
            Guide
          </Button>
        )}
        <Button
          variant="outlined"
          size="small"
          startIcon={phone ? undefined : <SwapIcon />}
          endIcon={<ArrowDropDownIcon />}
          onClick={(event) => setRoles(event.currentTarget)}
          disabled={switching}
          aria-haspopup="menu"
          aria-expanded={roles !== null}
          aria-label={`${roleLabel(current)}. Switch roles`}
          data-testid="demo-switch-button"
        >
          {roleLabel(current)}
        </Button>
      </Stack>
      <RoleMenu
        anchor={roles}
        current={current}
        onClose={() => setRoles(null)}
        onChoose={(role) => void onSwitch(role)}
      />
      <GuidePanel open={guide} onClose={() => setGuide(false)} />
    </Stack>
  );
}
