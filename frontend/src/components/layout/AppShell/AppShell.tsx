import './AppShell.css';
import { useCallback, useState, useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Tooltip from '@mui/material/Tooltip';
import Stack from '@mui/material/Stack';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import MenuIcon from '@mui/icons-material/Menu';
import CollapseIcon from '@mui/icons-material/KeyboardDoubleArrowLeft';
import ExpandIcon from '@mui/icons-material/KeyboardDoubleArrowRight';
import { Outlet } from 'react-router';
import clsx from 'clsx';
import { DemoBanner } from './DemoBanner';
import { NotificationBell } from './NotificationBell';
import { GuideRunner } from './GuideRunner';
import { ShellAccount } from './ShellAccount';
import { ShellFooter } from './ShellFooter';
import { ShellNav } from './ShellNav';
import { guideRun, subscribeGuide } from '../../../lib/guide';
import { regionalKey } from '../../../utils/regional';
import { usePhone } from '../../../hooks/usePhone';
import { useAccountActions, useFooterClinic, useNavCollapsed, useTourMenu } from './AppShell.hooks';
import type { ReactNode } from 'react';
import { type Clinic, type Portal } from '../../../api/generated';

export const FOOTER_PAGES = /\/(home|appointments\/new)$/;

const RAIL_QUERY = '(min-width: 720px) and (max-width: 1099px)';

export const NAV_COLLAPSED_KEY = 'pp-nav-collapsed';

export type NavItem = {
  to: string;
  label: string;
  testId: string;
  icon: ReactNode;
  badge?: number | undefined;
};

export type Props = {
  title: string;
  portal: Portal;
  nav: NavItem[];
  clinic?: Clinic | undefined;
};

export function AppShell({ title, portal, nav, clinic }: Props) {
  const phone = usePhone();
  const footer = useFooterClinic(portal, clinic);
  const narrow = useMediaQuery(RAIL_QUERY, { noSsr: true });
  const collapse = useNavCollapsed();
  const rail = narrow || collapse.collapsed;
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const touring = useSyncExternalStore(subscribeGuide, guideRun, guideRun) !== null;
  const tourMenu = useTourMenu(phone, menuOpen, closeMenu);
  const drawerOpen = menuOpen || (touring && tourMenu.wanted);
  const actions = useAccountActions(closeMenu);

  const brand = (
    <Typography className="shell-brand" component="p" title={title}>
      {title}
    </Typography>
  );
  const account = (
    <ShellAccount
      userName={actions.userName}
      otherRole={actions.otherRole}
      switching={actions.switching}
      onSwitch={(role) => void actions.onSwitch(role)}
      onLogout={() => void actions.onLogout()}
    />
  );

  return (
    <Stack
      direction="row"
      className={clsx('app-shell', portal, rail && !phone && 'rail')}
      data-testid={`${portal}-shell`}
    >
      {!phone && (
        <Stack component="aside" className="shell-sidebar">
          <Stack direction="row" className="shell-sidebar-head">
            {brand}
            <NotificationBell />
          </Stack>
          <ShellNav nav={nav} rail={rail} large={false} onNavigate={closeMenu} />
          {!narrow && (
            <Tooltip title={rail ? 'Expand the menu' : 'Collapse the menu'} placement="right">
              <ButtonBase
                className="shell-collapse"
                onClick={collapse.toggle}
                aria-label={rail ? 'Expand the menu' : 'Collapse the menu'}
                aria-pressed={rail}
                data-testid="nav-collapse-button"
              >
                {rail ? <ExpandIcon fontSize="small" /> : <CollapseIcon fontSize="small" />}
              </ButtonBase>
            </Tooltip>
          )}
          {account}
        </Stack>
      )}

      <Stack className="shell-main">
        {phone && (
          <Stack component="header" direction="row" className="shell-topbar">
            <IconButton edge="start" aria-label="Menu" onClick={() => setMenuOpen(true)}>
              <MenuIcon />
            </IconButton>
            {brand}
            <DemoBanner inBar />
            <NotificationBell />
          </Stack>
        )}
        {!phone && <DemoBanner />}
        <Box component="main" className="shell-content">
          <Outlet key={regionalKey()} />
        </Box>
        {footer && <ShellFooter clinic={footer} />}
      </Stack>

      <Snackbar
        open={actions.switchError !== null}
        autoHideDuration={6000}
        onClose={actions.clearSwitchError}
        message={actions.switchError}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        data-testid="switch-role-error"
      />

      <GuideRunner portal={portal} onMenu={tourMenu.show} />

      {phone && (
        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={closeMenu}
          disableEnforceFocus={touring}
          disableEscapeKeyDown={touring}
          slotProps={{ transition: { onEntered: tourMenu.entered, onExited: tourMenu.exited } }}
          classes={{ paper: clsx('app-shell-drawer', portal) }}
        >
          <Stack direction="row" className="shell-sidebar-head">
            {brand}
          </Stack>
          <ShellNav nav={nav} rail={rail} large onNavigate={closeMenu} />
          {account}
        </Drawer>
      )}
    </Stack>
  );
}
