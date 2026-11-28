import './VerifyEmailPage.css';
import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { verifyEmailMutation } from '../../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../api/queryClient';
import { PUBLIC } from '../../app/paths';
import { PublicPage } from '../../components/layout/PublicPage';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { mutate, isSuccess, isError } = useMutation({ ...verifyEmailMutation(), meta: NO_REFRESH });

  useEffect(() => {
    if (token) mutate({ body: { token } });
  }, [token, mutate]);

  return (
    <PublicPage className="verify-email-page" testId="verify-email-page">
      <Typography className="title" variant="h4" component="h1">
        Email confirmation
      </Typography>
      {isSuccess && (
        <Alert severity="success" data-testid="verify-done">
          Your email is confirmed.{' '}
          <Link component={RouterLink} to={PUBLIC.clinicLogin} underline="always">
            Continue
          </Link>
        </Alert>
      )}
      {(isError || !token) && (
        <Alert severity="error" data-testid="verify-failed">
          This link no longer works. Log in and send a new one from the notice at the top.
        </Alert>
      )}
    </PublicPage>
  );
}
