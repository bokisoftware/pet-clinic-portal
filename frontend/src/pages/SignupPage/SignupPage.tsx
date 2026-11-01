import './SignupPage.css'
import { Controller, useForm } from 'react-hook-form'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import { Link as RouterLink, useNavigate } from 'react-router'
import type { SignupInput } from '../../api/hooks/useAuthApi'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { applyServerErrors } from '../../lib/saveBarForm'
import { DemoCallout } from '../../components/DemoCallout'

const TIME_ZONES = Intl.supportedValuesOf('timeZone')

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

export function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const form = useForm<SignupInput>({
    defaultValues: {
      clinicName: '',
      address: '',
      timezone: browserTimeZone(),
      displayName: '',
      email: '',
      password: '',
    },
  })

  async function submit(values: SignupInput) {
    try {
      const me = await signup({
        ...values,
        clinicName: values.clinicName.trim(),
        address: values.address.trim(),
        displayName: values.displayName.trim(),
        email: values.email.trim(),
      })
      void navigate(homeFor(me), { replace: true })
    } catch (error) {
      applyServerErrors(form, error)
    }
  }

  const text = (
    name: keyof SignupInput,
    label: string,
    extra: { type?: string; autoComplete?: string } = {},
  ) => (
    <Controller
      name={name}
      control={form.control}
      rules={{
        required: `${label} is required`,
        ...(name === 'password' ? { minLength: { value: 8, message: 'At least 8 characters' } } : {}),
      }}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={label}
          fullWidth
          type={extra.type}
          autoComplete={extra.autoComplete}
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{ htmlInput: { 'data-testid': `signup-${name}-input` } }}
        />
      )}
    />
  )

  return (
    <Box className="signup-page" data-testid="signup-page">
      <Container maxWidth="sm">
        <Card className="card">
          <Typography className="brand" component="p">
            <PetsIcon fontSize="small" />
            Pet Portal
          </Typography>
          <Typography variant="h4" component="h1">
            Create your clinic
          </Typography>
          <DemoCallout />
          <Stack component="form" className="form" onSubmit={form.handleSubmit(submit)} noValidate>
            <Typography variant="subtitle2" component="h2" className="group">
              Clinic
            </Typography>
            {text('clinicName', 'Clinic name')}
            {text('address', 'Address', { autoComplete: 'street-address' })}
            <Controller
              name="timezone"
              control={form.control}
              render={({ field }) => (
                <Autocomplete
                  options={TIME_ZONES}
                  value={field.value}
                  disableClearable
                  onChange={(_, value) => field.onChange(value)}
                  renderInput={(params) => <TextField {...params} label="Time zone" />}
                />
              )}
            />
            <Typography variant="subtitle2" component="h2" className="group">
              You
            </Typography>
            {text('displayName', 'Your name', { autoComplete: 'name' })}
            {text('email', 'Email', { type: 'email', autoComplete: 'email' })}
            {text('password', 'Password', { type: 'password', autoComplete: 'new-password' })}
            {form.formState.errors.root && (
              <Alert severity="error" data-testid="signup-error">
                {form.formState.errors.root.message}
              </Alert>
            )}
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={form.formState.isSubmitting}
              data-testid="signup-button"
            >
              Create clinic
            </Button>
          </Stack>
          <Typography variant="body2" className="hint">
            <Link component={RouterLink} to="/">
              Log in instead
            </Link>
          </Typography>
        </Card>
      </Container>
    </Box>
  )
}
