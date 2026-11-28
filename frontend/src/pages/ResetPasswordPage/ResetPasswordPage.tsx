import './ResetPasswordPage.css';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { PUBLIC } from '../../app/paths';
import { SetPasswordForm } from '../../components/auth/SetPasswordForm';
import { PublicPage } from '../../components/layout/PublicPage';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const again = (
    <Link component={RouterLink} to={PUBLIC.forgot} underline="always">
      Send a new link
    </Link>
  );
  return (
    <PublicPage className="reset-password-page" testId="reset-password-page">
      <Typography className="title" variant="h4" component="h1">
        New password
      </Typography>
      {token ? (
        <SetPasswordForm
          token={token}
          submitLabel="Save password"
          failed="This link no longer works. Ask for a new one."
          errorTestId="reset-error"
          submitTestId="reset-button"
          afterError={again}
        />
      ) : (
        <Alert severity="error" data-testid="reset-error">
          This link is incomplete. {again}
        </Alert>
      )}
    </PublicPage>
  );
}
