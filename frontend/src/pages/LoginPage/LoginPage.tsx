import './LoginPage.css'
import { useState } from 'react'
import Container from '@mui/material/Container'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Link from '@mui/material/Link'
import Alert from '@mui/material/Alert'
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router'
import { useClinic } from '../../api/hooks/useClinics'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { LoginForm } from '../../components/LoginForm'

// data-* attributes cannot appear in typed slotProps literals; spreading a plain record sidesteps that.
const HELPER_TEST_ID: Record<string, string> = { 'data-testid': 'login-clinic-name' }

// /login and /c/:clinicSlug/login — owners and vets sign in to one clinic. The clinic code comes from the
// clinic (it is the slug in the URL the clinic sends out) and is pre-filled when the URL carries it.
export function LoginPage() {
  const { clinicSlug } = useParams()
  const [code, setCode] = useState(clinicSlug ?? '')
  const slug = code.trim().toLowerCase()
  const clinic = useClinic(slug || undefined)
  const { status, user, login } = useAuth()
  const navigate = useNavigate()

  if (
    status === 'authenticated' &&
    user &&
    user.role !== 'admin' &&
    (!clinicSlug || user.clinicSlug === clinicSlug)
  ) {
    return <Navigate to={homeFor(user)} replace />
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login({ clinicSlug: slug, ...values })
    void navigate(homeFor(me), { replace: true })
  }

  const inactive = clinic.isSuccess && !clinic.data.isActive

  return (
    <div className="login-page" data-testid="login-page">
      <Container maxWidth="xs">
        <Card className="card">
          <Typography className="brand" variant="overline">
            Pet Portal
          </Typography>
          <Typography className="title" variant="h4" component="h1">
            Login
          </Typography>
          <TextField
            label="Clinic code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            fullWidth
            autoComplete="organization"
            helperText={
              clinic.isSuccess
                ? clinic.data.name
                : clinic.isError && slug
                  ? 'No clinic with this code'
                  : 'Your clinic gave you this code'
            }
            error={clinic.isError && slug.length > 0}
            slotProps={{
              htmlInput: { 'data-testid': 'clinic-code-input' },
              formHelperText: { ...HELPER_TEST_ID },
            }}
          />
          {inactive && (
            <Alert severity="warning" data-testid="clinic-inactive">
              This clinic is no longer active.
            </Alert>
          )}
          <LoginForm onSubmit={onSubmit} disabled={!slug || inactive || !clinic.isSuccess} />
          {slug && clinic.isSuccess && clinic.data.isActive && (
            <Typography className="hint" variant="body2">
              New owner at {clinic.data.name}?{' '}
              <Link component={RouterLink} to={`/c/${slug}/register`} data-testid="register-link">
                Create an account
              </Link>
            </Typography>
          )}
        </Card>
      </Container>
    </div>
  )
}
