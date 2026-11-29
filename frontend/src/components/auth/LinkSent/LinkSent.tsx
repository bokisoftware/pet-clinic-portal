import './LinkSent.css';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router';
import type { Props } from './LinkSent.types';

export function LinkSent({ email, loginHref }: Props) {
  return (
    <div className="link-sent" data-testid="link-sent">
      <Alert severity="success">
        Check your email. A login link is on its way to {email}. It works once, for 15 minutes.
      </Alert>
      <Link component={RouterLink} to={loginHref} variant="body2">
        Log in
      </Link>
    </div>
  );
}
