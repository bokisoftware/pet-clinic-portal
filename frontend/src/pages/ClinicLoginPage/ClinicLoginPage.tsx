import './ClinicLoginPage.css'
import Container from '@mui/material/Container'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import Link from '@mui/material/Link'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { LoginForm } from '../../components/LoginForm'
import { STAFF_DEMO_ACCOUNTS } from '../../lib/demoAccounts'
import { DemoCallout } from '../../components/DemoCallout'

export function ClinicLoginPage() {
  const { status, user, login } = useAuth()
  const navigate = useNavigate()

  if (status === 'authenticated' && user && user.role !== 'owner')
    return <Navigate to={homeFor(user)} replace />

  async function onSubmit(values: LoginCredentials) {
    const me = await login(values)
    void navigate(homeFor(me), { replace: true })
  }

  return (
    <div className="clinic-login-page" data-testid="clinic-login-page">
      <Container maxWidth="xs">
        <Card className="card">
          <Typography className="brand" component="p">
            <PetsIcon fontSize="small" />
            Pet Portal
          </Typography>
          <Typography className="title" variant="h4" component="h1">
            Log in
          </Typography>
          <DemoCallout />
          <LoginForm onSubmit={onSubmit} demoAccounts={STAFF_DEMO_ACCOUNTS} />
          <Typography variant="body2" className="hint">
            <Link component={RouterLink} to="/signup" data-testid="signup-link">
              Create a clinic
            </Link>
          </Typography>
        </Card>
      </Container>
    </div>
  )
}
