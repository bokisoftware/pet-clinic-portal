import './DemoBanner.css';
import { useEffect, useRef, useState } from 'react';
import Badge from '@mui/material/Badge';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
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
import MailIcon from '@mui/icons-material/AlternateEmailOutlined';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { useDemoSession, type DemoRole } from '../../api/hooks/useDemo';
import { useUnreadMail } from '../../api/hooks/useMailbox';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { markRoute } from '../../lib/scenarios';
import { requestTour, type TourPortal } from '../../lib/tours';
import { EventsPanel } from '../EventsPanel';
import { ScenariosPanel } from '../ScenariosPanel';
import { usePhone } from '../../lib/usePhone';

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
  const session = useDemoSession(user?.demo === true);
  const [switching, setSwitching] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);
  const [scenarios, setScenarios] = useState(false);
  const [events, setEvents] = useState(false);
  const [help, setHelp] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const phone = usePhone();
  const root = useRef<HTMLElement | null>(null);
  const demo = user?.demo === true;
  const unreadMail = useUnreadMail(demo);
  const inMail = pathname === '/mail' || pathname.startsWith('/mail/');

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
        {!inMail &&
          (phone ? (
            <IconButton
              size="small"
              component={RouterLink}
              to="/mail"
              aria-label={unreadMail > 0 ? `Mail, ${unreadMail} unread` : 'Mail'}
              className="mail"
              data-testid="demo-mail-button"
            >
              <Badge badgeContent={unreadMail} color="error" invisible={unreadMail === 0}>
                <MailIcon fontSize="small" />
              </Badge>
            </IconButton>
          ) : (
            <Button
              size="small"
              component={RouterLink}
              to="/mail"
              startIcon={<MailIcon />}
              data-testid="demo-mail-button"
            >
              {unreadMail > 0 ? `Mail · ${unreadMail}` : 'Mail'}
            </Button>
          ))}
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
