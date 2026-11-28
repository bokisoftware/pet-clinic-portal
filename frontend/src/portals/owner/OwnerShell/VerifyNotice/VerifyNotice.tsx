import './VerifyNotice.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useMutation } from '@tanstack/react-query';
import { resendVerificationMutation } from '../../../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { useAuth } from '../../../../auth/useAuth';

export function VerifyNotice() {
  const { user } = useAuth();
  const resend = useMutation({ ...resendVerificationMutation(), meta: NO_REFRESH });
  if (!user || user.emailVerified) return null;
  return (
    <Alert
      severity="info"
      className="verify-notice"
      data-testid="verify-notice"
      action={
        <Button
          color="inherit"
          size="small"
          disabled={resend.isPending || resend.isSuccess}
          onClick={() => resend.mutate({ body: null })}
          data-testid="verify-resend"
        >
          {resend.isSuccess ? 'Sent' : 'Send again'}
        </Button>
      }
    >
      Confirm your email: we sent a link to {user.email}.
    </Alert>
  );
}
