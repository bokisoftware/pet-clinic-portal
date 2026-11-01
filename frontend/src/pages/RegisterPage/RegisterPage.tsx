import './RegisterPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Link from '@mui/material/Link'
import { Controller, useForm } from 'react-hook-form'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { ApiError, fieldErrorsOf } from '../../api/client'
import { useClinic } from '../../api/hooks/useClinics'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { DemoCallout } from '../../components/DemoCallout'

type Values = { email: string; password: string; displayName: string; phone: string }

const FIELDS: { name: keyof Values; label: string; type: string; autoComplete: string; testId: string }[] = [
  {
    name: 'displayName',
    label: 'Name',
    type: 'text',
    autoComplete: 'name',
    testId: 'display-name-input',
  },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', testId: 'email-input' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', testId: 'phone-input' },
  {
    name: 'password',
    label: 'Password (8+ characters)',
    type: 'password',
    autoComplete: 'new-password',
    testId: 'password-input',
  },
]

export function RegisterPage() {
  const { clinicSlug = '' } = useParams()
  const clinic = useClinic(clinicSlug)
  const { register } = useAuth()
  const navigate = useNavigate()
  const form = useForm<Values>({ defaultValues: { email: '', password: '', displayName: '', phone: '' } })
  const rootError = form.formState.errors.root?.message

  async function submit(values: Values) {
    try {
      const me = await register({ clinicSlug, ...values })
      void navigate(homeFor(me), { replace: true })
    } catch (err) {
      const details = fieldErrorsOf(err)
      for (const d of details) {
        if (d.path in values) form.setError(d.path as keyof Values, { message: d.message })
      }
      if (details.length === 0) {
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Registration failed. Try again.',
        })
      }
    }
  }

  return (
    <Box className="register-page" data-testid="register-page">
      <Container maxWidth="xs">
        <Card className="card">
          {clinic.isPending && <LoadingState label="Loading clinic" />}
          {clinic.isError && (
            <ErrorState message="This clinic could not be loaded." onRetry={() => void clinic.refetch()} />
          )}
          {clinic.isSuccess && (
            <>
              <Typography className="brand" component="p">
                <PetsIcon fontSize="small" />
                {clinic.data.name}
              </Typography>
              <Typography className="title" variant="h4" component="h1">
                Register
              </Typography>
              <DemoCallout />
              <form className="form" onSubmit={form.handleSubmit(submit)} noValidate>
                {FIELDS.map((f) => (
                  <Controller
                    key={f.name}
                    name={f.name}
                    control={form.control}
                    rules={{ required: `${f.label} is required` }}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        label={f.label}
                        type={f.type}
                        autoComplete={f.autoComplete}
                        fullWidth
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
                        slotProps={{ htmlInput: { 'data-testid': f.testId } }}
                      />
                    )}
                  />
                ))}
                {rootError && (
                  <Alert severity="error" data-testid="register-error">
                    {rootError}
                  </Alert>
                )}
                <Button
                  type="submit"
                  variant="contained"
                  disabled={form.formState.isSubmitting}
                  data-testid="register-button"
                >
                  Register
                </Button>
              </form>
              <Typography className="hint" variant="body2">
                <Link component={RouterLink} to={`/portal/${clinicSlug}`} data-testid="login-link">
                  Log in
                </Link>
              </Typography>
            </>
          )}
        </Card>
      </Container>
    </Box>
  )
}
