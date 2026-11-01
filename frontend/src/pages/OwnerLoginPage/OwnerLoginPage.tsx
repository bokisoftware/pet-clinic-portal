import './OwnerLoginPage.css'
import Container from '@mui/material/Container'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import Link from '@mui/material/Link'
import Alert from '@mui/material/Alert'
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router'
import { useClinic } from '../../api/hooks/useClinics'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { LoginForm } from '../../components/LoginForm'
import { ownerDemoAccounts } from '../../lib/demoAccounts'
import { DemoCallout } from '../../components/DemoCallout'

export function OwnerLoginPage() {
  const { clinicSlug = '' } = useParams()
  const clinic = useClinic(clinicSlug)
  const { status, user, login } = useAuth()
  const navigate = useNavigate()

  if (status === 'authenticated' && user && user.role === 'owner' && user.clinicSlug === clinicSlug) {
    return <Navigate to={homeFor(user)} replace />
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login({ clinicSlug, ...values })
    void navigate(homeFor(me), { replace: true })
  }

  return (
    <div className="owner-login-page" data-testid="login-page">
      <Container maxWidth="xs">
        <Card className="card">
          {clinic.isPending && <LoadingState label="Loading clinic" />}
          {clinic.isError && (
            <ErrorState message="There is no clinic at this address. Check the link your clinic gave you." />
          )}
          {clinic.isSuccess && (
            <>
              <Typography className="brand" component="p">
                <PetsIcon fontSize="small" />
                Pet Portal
              </Typography>
              <Typography className="title" variant="h4" component="h1" data-testid="login-clinic-name">
                {clinic.data.name}
              </Typography>
              <DemoCallout />
              {!clinic.data.isActive && (
                <Alert severity="warning" data-testid="clinic-inactive">
                  This clinic is no longer active.
                </Alert>
              )}
              <LoginForm
                onSubmit={onSubmit}
                disabled={!clinic.data.isActive}
                demoAccounts={ownerDemoAccounts(clinicSlug)}
              />
              {clinic.data.isActive && (
                <Typography className="hint" variant="body2">
                  <Link
                    component={RouterLink}
                    to={`/portal/${clinicSlug}/register`}
                    data-testid="register-link"
                  >
                    Create an account
                  </Link>
                </Typography>
              )}
            </>
          )}
        </Card>
      </Container>
    </div>
  )
}
