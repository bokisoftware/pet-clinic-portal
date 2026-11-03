import './MailList.css';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import type { MailboxItem } from '../../../api/campaigns';
import { formatDate, formatTime } from '../../../api/format';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';

type Props = {
  items: MailboxItem[] | undefined;
  selectedId: string | undefined;
  error: boolean;
  onRetry: () => void;
};

function received(iso: string): string {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? formatTime(iso) : formatDate(iso);
}

export function MailList({ items, selectedId, error, onRetry }: Props) {
  if (error && !items) {
    return (
      <Stack className="mail-list">
        <ErrorState message="Your mail could not be loaded." onRetry={onRetry} />
      </Stack>
    );
  }
  if (!items) {
    return (
      <Stack className="mail-list" role="status" aria-busy aria-label="Loading mail">
        {[0, 1, 2].map((index) => (
          <Stack key={index} className="skeleton">
            <Skeleton variant="text" width="50%" />
            <Skeleton variant="text" width="80%" />
          </Stack>
        ))}
      </Stack>
    );
  }
  if (items.length === 0) {
    return (
      <Stack className="mail-list">
        <EmptyState
          message="No mail yet. Email from your clinic, such as visit confirmations, reminders, invoices and its news, arrives here."
          testId="mail-empty"
        />
      </Stack>
    );
  }
  return (
    <List component="nav" className="mail-list" aria-label="Messages" disablePadding data-testid="mail-list">
      {items.map((item) => (
        <ListItemButton
          key={item.id}
          component={RouterLink}
          to={`/mail/${encodeURIComponent(item.id)}`}
          selected={item.id === selectedId}
          className={clsx('item', !item.read && 'unread')}
          data-testid="mail-item"
          data-unread={!item.read}
        >
          <Stack className="text">
            <Stack direction="row" className="top">
              <Typography variant="body2" className="from">
                {item.from}
              </Typography>
              <Typography variant="caption" className="date">
                {received(item.receivedAt)}
              </Typography>
            </Stack>
            <Typography variant="body2" className="subject">
              {item.subject}
            </Typography>
            <Typography variant="caption" className="snippet">
              {item.snippet}
            </Typography>
          </Stack>
        </ListItemButton>
      ))}
    </List>
  );
}
