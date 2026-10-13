import './ClinicLoginPage.css'
import Container from '@mui/material/Container'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import { Navigate, useNavigate } from 'react-router'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { LoginForm } from '../../components/LoginForm'

// `/`: the clinic (staff) login. Email identifies the clinic; nothing here names clinics or administration (ADR 0009).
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
          <Typography className="brand" variant="overline">
            Pet Portal
          </Typography>
          <Typography className="title" variant="h4" component="h1">
            Welcome to Pet Portal
          </Typography>
          <Typography className="lead" variant="body1">
            Clinic login. Pet owners use the portal link their clinic gave them.
          </Typography>
          <LoginForm onSubmit={onSubmit} />
        </Card>
      </Container>
    </div>
  )
}
