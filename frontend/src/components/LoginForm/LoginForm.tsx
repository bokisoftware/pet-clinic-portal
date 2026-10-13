import './LoginForm.css'
import { Controller, useForm } from 'react-hook-form'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import { ApiError } from '../../api/client'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'

type Props = {
  onSubmit: (values: LoginCredentials) => Promise<void>
  disabled?: boolean
}

// Email + password form shared by the clinic and admin login pages. The API is the authority on credentials.
export function LoginForm({ onSubmit, disabled = false }: Props) {
  const form = useForm<LoginCredentials>({ defaultValues: { email: '', password: '' } })
  const rootError = form.formState.errors.root?.message

  async function submit(values: LoginCredentials) {
    try {
      await onSubmit(values)
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 401
          ? 'Email or password is incorrect.'
          : 'Login failed. Try again.'
      form.setError('root', { message })
    }
  }

  return (
    <form className="login-form" onSubmit={form.handleSubmit(submit)} noValidate>
      <Controller
        name="email"
        control={form.control}
        rules={{ required: 'Email is required' }}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Email"
            type="email"
            autoComplete="email"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'email-input' } }}
          />
        )}
      />
      <Controller
        name="password"
        control={form.control}
        rules={{ required: 'Password is required' }}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Password"
            type="password"
            autoComplete="current-password"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'password-input' } }}
          />
        )}
      />
      {rootError && (
        <Alert className="error" severity="error" data-testid="login-error">
          {rootError}
        </Alert>
      )}
      <Button
        className="submit"
        type="submit"
        variant="contained"
        size="large"
        disabled={disabled || form.formState.isSubmitting}
        data-testid="login-button"
      >
        Log in
      </Button>
    </form>
  )
}
