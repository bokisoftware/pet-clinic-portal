import './DemoBanner.css';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SwapIcon from '@mui/icons-material/SwapHorizOutlined';
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined';
import TourIcon from '@mui/icons-material/TourOutlined';
import ChecklistIcon from '@mui/icons-material/ChecklistOutlined';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import AiIcon from '@mui/icons-material/AutoAwesomeOutlined';
import EventsIcon from '@mui/icons-material/StreamOutlined';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../api/generated/portal/@tanstack/react-query.gen';
import { aiFallbackUsed, subscribeAiFallback } from '../../lib/aiFallback';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { markRoute } from '../../lib/scenarios';
import { requestTour } from '../../lib/tours';
import type { TourPortal } from '../../lib/tours.types';
import { EventsPanel } from '../EventsPanel';
import { ScenariosPanel } from '../ScenariosPanel';
import { usePhone } from '../../lib/usePhone';
import type { DemoRole } from '../../api/generated/portal';

const SESSION_REFRESH_MS = 60 * 1000;

const SWITCH_LABELS: Record<DemoRole, { full: string; short: string }> = {
  owner: { full: 'View as pet owner', short: 'Owner' },
  vet: { full: 'View as vet', short: 'Vet' },
};

function aiLabel(session: { aiExhausted: boolean; aiCallsLeft: number } | undefined): string | null {
  if (!session) return null;
  return session.aiExhausted ? 'AI used up' : `${session.aiCallsLeft} AI requests left`;
}

export function DemoBanner() {
  const { user, switchDemo } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useQuery({
    ...getDemoSessionOptions(),
    enabled: user?.demo === true,
    refetchInterval: SESSION_REFRESH_MS,
  });
  const fellBack = useSyncExternalStore(subscribeAiFallback, aiFallbackUsed, aiFallbackUsed);
  useEffect(() => {
    if (fellBack) void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
  }, [fellBack, queryClient]);
  const [switching, setSwitching] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);
  const [scenarios, setScenarios] = useState(false);
  const [events, setEvents] = useState(false);
  const [help, setHelp] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const phone = usePhone();
  const root = useRef<HTMLElement | null>(null);
  const demo = user?.demo === true;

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
  }, [demo]);

  useEffect(() => {
    if (user?.demo) markRoute(pathname);
  }, [pathname, user?.demo]);

  if (!user?.demo) return null;

  const portal: TourPortal = user.role;
  const target: DemoRole = user.role === 'owner' ? 'vet' : 'owner';
  const ai = switchFailed ? 'Switching failed. Try again.' : aiLabel(session.data);

  async function onSwitch() {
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

  function choose(action: () => void) {
    setHelp(null);
    action();
  }

  return (
    <Stack
      component="aside"
      ref={root}
      direction="row"
      className="demo-banner"
      data-testid="demo-banner"
      aria-label="Demo"
    >
      <Typography variant="body2" className="line">
        <span className="headline">Demo</span>
        {ai && (
          <span className="ai" data-testid="demo-ai-left">
            {' · '}
            {ai}
          </span>
        )}
      </Typography>
      <Stack direction="row" className="actions">
        <Button
          size="small"
          startIcon={<HelpIcon />}
          onClick={(event) => setHelp(event.currentTarget)}
          aria-haspopup="menu"
          data-testid="scenarios-button"
        >
          Help
        </Button>
        <Button
          variant="outlined"
          size="small"
          startIcon={<SwapIcon />}
          onClick={() => void onSwitch()}
          disabled={switching}
          data-testid="demo-switch-button"
        >
          {phone ? SWITCH_LABELS[target].short : SWITCH_LABELS[target].full}
        </Button>
      </Stack>
      <Menu
        anchorEl={help}
        open={help !== null}
        onClose={() => setHelp(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        data-testid="help-menu"
      >
        <MenuItem onClick={() => choose(() => requestTour(portal))} data-testid="help-tour">
          <ListItemIcon>
            <TourIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Tour this portal</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => choose(() => setScenarios(true))} data-testid="help-scenarios">
          <ListItemIcon>
            <ChecklistIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Guided scenarios</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => choose(() => setEvents(true))} data-testid="help-events">
          <ListItemIcon>
            <EventsIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Under the hood</ListItemText>
        </MenuItem>
        <MenuItem
          component={RouterLink}
          to="/demo/how-it-works"
          onClick={() => setHelp(null)}
          data-testid="help-how"
        >
          <ListItemIcon>
            <InfoIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>How the demo works</ListItemText>
        </MenuItem>
        <MenuItem component={RouterLink} to="/demo/ai" onClick={() => setHelp(null)} data-testid="help-ai">
          <ListItemIcon>
            <AiIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>AI features</ListItemText>
        </MenuItem>
      </Menu>
      <ScenariosPanel open={scenarios} onClose={() => setScenarios(false)} />
      <EventsPanel open={events} onClose={() => setEvents(false)} />
    </Stack>
  );
}
