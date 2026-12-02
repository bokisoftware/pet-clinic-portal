import './LinkLogin.css';
import { type FormEvent, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { sendLoginLinkMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';

export type Props = {
  email: string;
  onEmail: (email: string) => void;
  clinicSlug?: string | undefined;
  disabled?: boolean;
};

export function LinkLogin({ email, onEmail, clinicSlug, disabled = false }: Props) {
  const send = useMutation({ ...sendLoginLinkMutation(), meta: NO_REFRESH });
  const [missing, setMissing] = useState(false);
  const address = email.trim();

  function request(event: FormEvent) {
    event.preventDefault();
    if (!address.includes('@')) {
      setMissing(true);
      return;
    }
    setMissing(false);
    send.mutate({ body: clinicSlug ? { email: address, clinicSlug } : { email: address } });
  }

  if (send.isSuccess)
    return (
      <div className="link-login">
        <Alert severity="success" data-testid="login-link-sent">
          Check your email. If {address} has an account, a login link is on its way. It works once, for 15
          minutes.
        </Alert>
        <Button variant="outlined" onClick={() => send.reset()} data-testid="login-link-again">
          Use another email
        </Button>
      </div>
    );

  return (
    <form className="link-login" onSubmit={request} noValidate>
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        fullWidth
        value={email}
        onChange={(event) => onEmail(event.target.value)}
        error={missing}
        helperText={missing ? 'Enter your email' : undefined}
        slotProps={{ htmlInput: { 'data-testid': 'email-input' } }}
      />
      {send.isError && (
        <Alert severity="error" data-testid="login-link-error">
          The link could not be sent. Try again.
        </Alert>
      )}
      <Button
        className="submit"
        type="submit"
        fullWidth
        variant="contained"
        disabled={disabled || send.isPending}
        data-testid="login-link-button"
      >
        Continue with email
      </Button>
    </form>
  );
}
