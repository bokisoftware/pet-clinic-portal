import './LoginPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router'
import { useClinic } from '../../api/hooks/useClinics'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { LoginForm } from '../../components/LoginForm'

// /c/:clinicSlug/login — owners and vets of one clinic (section 8).
export function LoginPage() {
  const { clinicSlug = '' } = useParams()
  const clinic = useClinic(clinicSlug)
  const { status, user, login } = useAuth()
  const navigate = useNavigate()

  if (status === 'authenticated' && user && user.clinicSlug === clinicSlug) {
    return <Navigate to={homeFor(user)} replace />
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login({ clinicSlug, ...values })
    void navigate(homeFor(me), { replace: true })
  }

  return (
    <Container className="login-page" maxWidth="xs" data-testid="login-page">
      {clinic.isPending && <LoadingState label="Loading clinic" />}
      {clinic.isError && (
        <ErrorState message="This clinic could not be loaded." onRetry={() => void clinic.refetch()} />
      )}
      {clinic.isSuccess && (
        <>
          <Typography className="clinic" variant="overline" data-testid="login-clinic-name">
            {clinic.data.name}
          </Typography>
          <Typography className="title" variant="h4" component="h1">
            Log in
          </Typography>
          <LoginForm onSubmit={onSubmit} />
          <Typography className="hint" variant="body2">
            New here?{' '}
            <Link component={RouterLink} to={`/c/${clinicSlug}/register`} data-testid="register-link">
              Create an owner account
            </Link>
          </Typography>
          <Typography className="hint" variant="body2">
            <Link component={RouterLink} to="/" data-testid="home-link">
              All clinics
            </Link>
          </Typography>
        </>
      )}
    </Container>
  )
}
