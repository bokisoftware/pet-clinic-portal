import './AppShell.css';
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import MenuIcon from '@mui/icons-material/Menu';
import { Outlet } from 'react-router';
import clsx from 'clsx';
import { DemoBanner } from './DemoBanner';
import { NotificationBell } from './NotificationBell';
import { PortalTour } from './PortalTour';
import { usePortalTour } from './PortalTour/PortalTour.hooks';
import { ShellAccount } from './ShellAccount';
import { ShellFooter } from './ShellFooter';
import { ShellNav } from './ShellNav';
import { regionalKey } from '../../../lib/regional';
import { usePhone } from '../../../lib/usePhone';
import type { Props } from './AppShell.types';
import { RAIL_QUERY } from './AppShell.constants';
import { useAccountActions, useTourMenu } from './AppShell.hooks';

export function AppShell({ title, portal, nav, clinic }: Props) {
  const phone = usePhone();
  const rail = useMediaQuery(RAIL_QUERY, { noSsr: true });
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const tour = usePortalTour(portal);
  const tourMenu = useTourMenu(phone, menuOpen, closeMenu);
  const drawerOpen = menuOpen || (tour.running && tourMenu.wanted);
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
    <Stack direction="row" className={clsx('app-shell', portal)} data-testid={`${portal}-shell`}>
      {!phone && (
        <Stack component="aside" className="shell-sidebar">
          <Stack direction="row" className="shell-sidebar-head">
            {brand}
            <NotificationBell />
          </Stack>
          <ShellNav nav={nav} rail={rail} large={false} onNavigate={closeMenu} />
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
            <NotificationBell />
          </Stack>
        )}
        <DemoBanner />
        <Box component="main" className="shell-content">
          <Outlet key={regionalKey()} />
        </Box>
        {clinic && <ShellFooter clinic={clinic} />}
      </Stack>

      <Snackbar
        open={actions.switchError !== null}
        autoHideDuration={6000}
        onClose={actions.clearSwitchError}
        message={actions.switchError}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        data-testid="switch-role-error"
      />

      <PortalTour tour={tour} onMenu={tourMenu.show} />

      {phone && (
        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={closeMenu}
          disableEnforceFocus={tour.running}
          disableEscapeKeyDown={tour.running}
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
