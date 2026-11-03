import './MailPage.css';
import { useEffect } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import MailIcon from '@mui/icons-material/AlternateEmailOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import clsx from 'clsx';
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { useMailbox, useMailMessage } from '../../api/hooks/useMailbox';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import { DemoBanner } from '../../components/DemoBanner';
import { LoadingState } from '../../components/LoadingState';
import { mailLoginPath, mailTitle } from '../../lib/mail';
import { usePhone } from '../../lib/usePhone';
import { MailList } from './MailList';
import { MailMessage } from './MailMessage';

function messageError(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) return 'This message is not in your mailbox.';
  return 'The message could not be opened. Try again.';
}

export function MailPage() {
  const { status, user, logout } = useAuth();
  const { messageId } = useParams();
  const navigate = useNavigate();
  const phone = usePhone();
  const signedIn = status === 'authenticated';
  const mailbox = useMailbox(signedIn);
  const message = useMailMessage(signedIn ? messageId : undefined);
  const unread = mailbox.data?.filter((item) => !item.read).length ?? 0;

  useEffect(() => {
    const previous = document.title;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    document.title = mailTitle(unread);
  }, [unread]);

  if (status === 'loading') {
    return (
      <Stack className="mail-page" data-testid="mail-page">
        <LoadingState label="Checking your session" />
      </Stack>
    );
  }
  if (!signedIn || !user) return <Navigate to="/mail/login" replace />;

  async function signOut() {
    if (!user) return;
    const target = mailLoginPath(user);
    await logout();
    void navigate(target, { replace: true });
  }

  const showList = !phone || messageId === undefined;
  const showMessage = !phone || messageId !== undefined;

  return (
    <Stack className="mail-page" data-testid="mail-page">
      <DemoBanner />
      <Stack component="header" direction="row" className="mail-bar">
        <Typography component="h1" className="brand">
          <MailIcon fontSize="small" />
          Mail
        </Typography>
        {!phone && (
          <Typography variant="body2" className="address" data-testid="mail-address">
            {user.email}
          </Typography>
        )}
        <Stack direction="row" className="actions">
          <Tooltip title="Refresh">
            <IconButton
              onClick={() => void mailbox.refetch()}
              disabled={mailbox.isFetching}
              aria-label="Refresh"
              data-testid="mail-refresh"
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Button component={RouterLink} to={homeFor(user)} data-testid="mail-portal-link">
            {phone ? 'Portal' : 'Back to the portal'}
          </Button>
          <Button onClick={() => void signOut()} data-testid="mail-sign-out">
            Sign out
          </Button>
        </Stack>
      </Stack>
      <Paper variant="outlined" component="main" className={clsx('panes', phone && 'phone')}>
        {showList && (
          <Stack className="list-pane">
            <MailList
              items={mailbox.data}
              selectedId={messageId}
              error={mailbox.isError}
              onRetry={() => void mailbox.refetch()}
            />
          </Stack>
        )}
        {showMessage && (
          <Stack className="message-pane">
            <MailMessage
              message={message.data}
              selected={messageId !== undefined}
              error={message.isError ? messageError(message.error) : null}
              onRetry={() => void message.refetch()}
              onBack={phone ? () => void navigate('/mail') : undefined}
            />
          </Stack>
        )}
      </Paper>
    </Stack>
  );
}
