import './AppShell.css'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import { NavLink, Outlet, useNavigate } from 'react-router'
import clsx from 'clsx'
import { useAuth } from '../../auth/useAuth'
import { loginFor } from '../../auth/store'
import { NotificationBell } from '../NotificationBell'

export type NavItem = { to: string; label: string; testId: string }

type Props = {
  title: string
  portal: 'owner' | 'vet' | 'admin'
  nav: NavItem[]
}

// Shared frame for the three portals: AppBar, navigation slot, NotificationBell slot, logout (section 3).
export function AppShell({ title, portal, nav }: Props) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function onLogout() {
    const target = user ? loginFor(user.role, user.clinicSlug) : '/'
    await logout()
    void navigate(target, { replace: true })
  }

  return (
    <div className={clsx('app-shell', portal)} data-testid={`${portal}-shell`}>
      <AppBar position="static" color="primary" elevation={1}>
        <Toolbar className="toolbar">
          <Typography className="title" variant="h6" component="h1">
            {title}
          </Typography>
          <nav className="nav" aria-label="Portal navigation">
            {nav.map((item) => (
              <Button
                key={item.to}
                className="nav-link"
                color="inherit"
                component={NavLink}
                to={item.to}
                data-testid={item.testId}
              >
                {item.label}
              </Button>
            ))}
          </nav>
          <div className="spacer" />
          <div className="bell-slot">
            <NotificationBell />
          </div>
          <Typography className="user" variant="body2" data-testid="shell-user-name">
            {user?.displayName}
          </Typography>
          <Button
            className="logout"
            color="inherit"
            variant="outlined"
            size="small"
            onClick={onLogout}
            data-testid="logout-button"
          >
            Log out
          </Button>
        </Toolbar>
      </AppBar>
      <Container className="content" maxWidth="lg" component="main">
        <Outlet />
      </Container>
    </div>
  )
}
