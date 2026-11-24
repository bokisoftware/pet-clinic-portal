import './DemoBanner.css';
import { useEffect, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SwapIcon from '@mui/icons-material/SwapHorizOutlined';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined';
import { useLocation, useNavigate } from 'react-router';
import { homeFor } from '../../../../auth/store';
import { useAuth } from '../../../../auth/useAuth';
import { markRoute } from '../../../../lib/scenarios';
import { EventsPanel } from './EventsPanel';
import { ScenariosPanel } from './ScenariosPanel';
import { usePhone } from '../../../../lib/usePhone';
import type { DemoRole, Portal } from '../../../../api/generated';
import { roleLabel } from './DemoBanner.constants';
import { useDemoSession, usePublishedHeight } from './DemoBanner.hooks';
import { HelpMenu } from './HelpMenu';
import { RoleMenu } from './RoleMenu';
import { aiLabel } from './DemoBanner.helpers';

export function DemoBanner() {
  const { user, switchDemo } = useAuth();
  const navigate = useNavigate();
  const demo = user?.demo === true;
  const session = useDemoSession(demo);
  const [switching, setSwitching] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);
  const [scenarios, setScenarios] = useState(false);
  const [events, setEvents] = useState(false);
  const [help, setHelp] = useState<HTMLElement | null>(null);
  const [roles, setRoles] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const phone = usePhone();
  const root = useRef<HTMLElement | null>(null);
  usePublishedHeight(root, demo);

  useEffect(() => {
    if (user?.demo) markRoute(pathname, user.role);
  }, [pathname, user?.demo, user?.role]);

  if (!user?.demo) return null;

  const portal: Portal = user.role;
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
          startIcon={phone ? undefined : <SwapIcon />}
          endIcon={<ArrowDropDownIcon />}
          onClick={(event) => setRoles(event.currentTarget)}
          disabled={switching}
          aria-haspopup="menu"
          aria-expanded={roles !== null}
          aria-label={`Viewing as: ${roleLabel(current)}. Switch roles`}
          data-testid="demo-switch-button"
        >
          {phone ? roleLabel(current) : `Viewing as: ${roleLabel(current)}`}
        </Button>
      </Stack>
      <RoleMenu
        anchor={roles}
        current={current}
        onClose={() => setRoles(null)}
        onChoose={(role) => void onSwitch(role)}
      />
      <HelpMenu
        anchor={help}
        portal={portal}
        onClose={() => setHelp(null)}
        onScenarios={() => setScenarios(true)}
        onEvents={() => setEvents(true)}
      />
      <ScenariosPanel open={scenarios} onClose={() => setScenarios(false)} />
      <EventsPanel open={events} onClose={() => setEvents(false)} />
    </Stack>
  );
}
