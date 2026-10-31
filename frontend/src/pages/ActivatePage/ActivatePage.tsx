import './ActivatePage.css'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Container from '@mui/material/Container'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import { Controller, useForm } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useClinic } from '../../api/hooks/useClinics'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'

type Values = { password: string }

export function ActivatePage() {
  const { clinicSlug = '' } = useParams()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const clinic = useClinic(clinicSlug)
  const { activate } = useAuth()
  const navigate = useNavigate()
  const form = useForm<Values>({ defaultValues: { password: '' } })
  const rootError = form.formState.errors.root?.message

  async function submit(values: Values) {
    try {
      const me = await activate({ token, password: values.password })
      void navigate(homeFor(me), { replace: true })
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : 'Activation failed. Try again.',
      })
    }
  }

  return (
    <Box className="activate-page" data-testid="activate-page">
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
                Set your password
              </Typography>
              {token ? (
                <form className="form" onSubmit={form.handleSubmit(submit)} noValidate>
                  <Controller
                    name="password"
                    control={form.control}
                    rules={{
                      required: 'Password is required',
                      minLength: { value: 8, message: 'At least 8 characters' },
                    }}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        label="Password (8+ characters)"
                        type="password"
                        autoComplete="new-password"
                        fullWidth
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
                        slotProps={{ htmlInput: { 'data-testid': 'password-input' } }}
                      />
                    )}
                  />
                  {rootError && (
                    <Alert severity="error" data-testid="activate-error">
                      {rootError}
                    </Alert>
                  )}
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={form.formState.isSubmitting}
                    data-testid="activate-button"
                  >
                    Activate
                  </Button>
                </form>
              ) : (
                <Alert severity="error" data-testid="activate-error">
                  This invite link is incomplete. Ask the clinic for a new one.
                </Alert>
              )}
            </>
          )}
        </Card>
      </Container>
    </Box>
  )
}
