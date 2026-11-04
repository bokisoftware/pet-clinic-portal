import './AppShell.css';
import { useEffect, useState, type ReactNode } from 'react';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/LogoutOutlined';
import AdminIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import ClinicIcon from '@mui/icons-material/LocalHospitalOutlined';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/useAuth';
import { homeFor, loginFor } from '../../auth/store';
import { DemoBanner } from '../DemoBanner';
import { NotificationBell } from '../NotificationBell';
import { PortalTour } from '../PortalTour';
import type { Clinic } from '../../api/generated/portal';
import { describeTodayHours } from '../../lib/clinic';
import { regionalKey } from '../../lib/regional';
import { usePhone } from '../../lib/usePhone';

export type NavItem = {
  to: string;
  label: string;
  testId: string;
  icon: ReactNode;
  badge?: number | undefined;
};

type Props = {
  title: string;
  portal: 'owner' | 'vet' | 'admin';
  nav: NavItem[];
  clinic?: Clinic | undefined;
};

const RAIL_QUERY = '(min-width: 720px) and (max-width: 1099px)';

export function AppShell({ title, portal, nav, clinic }: Props) {
  const { user, logout, switchRole } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const phone = usePhone();
  const rail = useMediaQuery(RAIL_QUERY, { noSsr: true });
  const [menuOpen, setMenuOpen] = useState(false);
  const [touring, setTouring] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function onLogout() {
    const target = user ? loginFor(user.role, user.clinicSlug) : '/';
    await logout();
    void navigate(target, { replace: true });
  }

  const otherRole = user?.roles.find(
    (role): role is 'vet' | 'admin' => role !== user.role && role !== 'owner',
  );

  async function onSwitch(role: 'vet' | 'admin') {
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

  const brand = (
    <Typography className="shell-brand" component="p" title={title}>
      {title}
    </Typography>
  );

  const links = (large: boolean) => (
    <List component="nav" aria-label="Portal navigation" className="shell-nav" disablePadding>
      {nav.map((item) => (
        <Tooltip key={item.to} title={rail ? item.label : ''} placement="right">
          <ListItemButton
            component={NavLink}
            to={item.to}
            className={clsx('shell-nav-item', large && 'shell-large')}
            data-testid={item.testId}
          >
            <ListItemIcon className="shell-nav-icon">
              <Badge
                badgeContent={item.badge}
                color="error"
                invisible={!item.badge}
                data-testid={`${item.testId}-badge`}
              >
                {item.icon}
              </Badge>
            </ListItemIcon>
            <ListItemText primary={item.label} className="shell-nav-label" />
          </ListItemButton>
        </Tooltip>
      ))}
    </List>
  );

  const account = (
    <Stack direction="row" className="shell-account">
      <Typography className="shell-user" variant="body2" data-testid="shell-user-name" noWrap>
        {user?.displayName}
      </Typography>
      {otherRole && (
        <Tooltip title={otherRole === 'admin' ? 'Admin console' : 'Clinic portal'}>
          <span className="shell-switch-wrap">
            <IconButton
              className="shell-switch"
              onClick={() => void onSwitch(otherRole)}
              disabled={switching}
              aria-label={
                otherRole === 'admin' ? 'Switch to the admin console' : 'Switch to the clinic portal'
              }
              data-testid="switch-role-button"
            >
              {otherRole === 'admin' ? <AdminIcon fontSize="small" /> : <ClinicIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      )}
      <Tooltip title="Log out">
        <IconButton
          className="shell-logout"
          onClick={onLogout}
          aria-label="Log out"
          data-testid="logout-button"
        >
          <LogoutIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );

  return (
    <Stack direction="row" className={clsx('app-shell', portal)} data-testid={`${portal}-shell`}>
      {!phone && (
        <Stack component="aside" className="shell-sidebar">
          <Stack direction="row" className="shell-sidebar-head">
            {brand}
            <NotificationBell />
          </Stack>
          {links(false)}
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
        {clinic && (
          <Box component="footer" className="shell-footer" data-testid="shell-footer">
            <Typography variant="body2" className="shell-footer-title">
              {clinic.name}
            </Typography>
            <Typography variant="body2" className="shell-footer-line">
              {clinic.address}
            </Typography>
            <Typography variant="body2" className="shell-footer-line" data-testid="footer-hours">
              {describeTodayHours(clinic)}
            </Typography>
          </Box>
        )}
      </Stack>

      <Snackbar
        open={switchError !== null}
        autoHideDuration={6000}
        onClose={() => setSwitchError(null)}
        message={switchError}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        data-testid="switch-role-error"
      />

      <PortalTour portal={portal} phone={phone} onMenu={setMenuOpen} onActive={setTouring} />

      {phone && (
        <Drawer
          anchor="left"
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          disableEnforceFocus={touring}
          disableEscapeKeyDown={touring}
          classes={{ paper: clsx('app-shell-drawer', portal) }}
        >
          <Stack direction="row" className="shell-sidebar-head">
            {brand}
          </Stack>
          {links(true)}
          {account}
        </Drawer>
      )}
    </Stack>
  );
}
