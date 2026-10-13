import './AdminLoginPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { LoginForm } from '../../components/LoginForm'

// /admin/login — admins only; no clinic slug is sent (section 8).
export function AdminLoginPage() {
  const { status, user, login } = useAuth()
  const navigate = useNavigate()

  if (status === 'authenticated' && user && user.role === 'admin') {
    return <Navigate to={homeFor(user)} replace />
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login(values)
    void navigate(homeFor(me), { replace: true })
  }

  return (
    <Container className="admin-login-page" maxWidth="xs" data-testid="admin-login-page">
      <Typography className="kicker" variant="overline">
        Administration
      </Typography>
      <Typography className="title" variant="h4" component="h1">
        Admin log in
      </Typography>
      <LoginForm onSubmit={onSubmit} />
      <Typography className="hint" variant="body2">
        <Link component={RouterLink} to="/" data-testid="home-link">
          All clinics
        </Link>
      </Typography>
    </Container>
  )
}
