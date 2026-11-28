import './LinkLogin.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useMutation } from '@tanstack/react-query';
import { sendLoginLinkMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import type { Props } from './LinkLogin.types';

export function LinkLogin({ email, clinicSlug, disabled = false }: Props) {
  const send = useMutation({ ...sendLoginLinkMutation(), meta: NO_REFRESH });
  const [missing, setMissing] = useState(false);
  const address = email.trim();

  function request() {
    if (!address.includes('@')) {
      setMissing(true);
      return;
    }
    setMissing(false);
    send.mutate({ body: clinicSlug ? { email: address, clinicSlug } : { email: address } });
  }

  return (
    <div className="link-login">
      <Button
        fullWidth
        variant="outlined"
        disabled={disabled || send.isPending}
        onClick={request}
        data-testid="login-link-button"
      >
        Email me a login link
      </Button>
      {missing && (
        <Alert severity="info" data-testid="login-link-missing">
          Type your email above first.
        </Alert>
      )}
      {send.isSuccess && (
        <Alert severity="success" data-testid="login-link-sent">
          If {address} has an account, a login link is on its way. It works once, for 15 minutes.
        </Alert>
      )}
      {send.isError && (
        <Alert severity="error" data-testid="login-link-error">
          The link could not be sent. Try again.
        </Alert>
      )}
    </div>
  );
}
