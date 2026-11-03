import './MailMessage.css';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import type { MailboxMessage } from '../../../api/campaigns';
import { formatDateTime } from '../../../api/format';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { withBaseTarget } from '../../../lib/mail';

type Props = {
  message: MailboxMessage | undefined;
  selected: boolean;
  error: string | null;
  onRetry: () => void;
  onBack: (() => void) | undefined;
};

export function MailMessage({ message, selected, error, onRetry, onBack }: Props) {
  const back = onBack && (
    <IconButton edge="start" onClick={onBack} aria-label="Back to the messages" data-testid="mail-back">
      <ArrowBackIcon />
    </IconButton>
  );
  if (!selected) {
    return (
      <Stack className="mail-message empty">
        <EmptyState message="Choose a message to read it." />
      </Stack>
    );
  }
  if (error) {
    return (
      <Stack className="mail-message">
        {back}
        <ErrorState message={error} onRetry={onRetry} />
      </Stack>
    );
  }
  if (!message) {
    return (
      <Stack className="mail-message" role="status" aria-busy aria-label="Opening the message">
        {back}
        <Skeleton variant="text" width="60%" height={32} />
        <Skeleton variant="text" width="40%" />
        <Skeleton variant="rectangular" height={240} />
      </Stack>
    );
  }
  return (
    <Stack component="article" className="mail-message" data-testid="mail-message">
      <Stack direction="row" className="head">
        {back}
        <Stack className="meta">
          <Typography variant="h6" component="h2" className="subject" data-testid="mail-subject">
            {message.subject}
          </Typography>
          <Typography variant="body2" className="line">
            From {message.from}
          </Typography>
          <Typography variant="body2" className="line">
            To {message.to} · {formatDateTime(message.receivedAt)}
          </Typography>
        </Stack>
      </Stack>
      {message.html ? (
        <Box
          component="iframe"
          className="frame"
          title={`Message: ${message.subject}`}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          srcDoc={withBaseTarget(message.html)}
          data-testid="mail-frame"
        />
      ) : (
        <Typography component="pre" variant="body2" className="text" data-testid="mail-text">
          {message.text}
        </Typography>
      )}
    </Stack>
  );
}
