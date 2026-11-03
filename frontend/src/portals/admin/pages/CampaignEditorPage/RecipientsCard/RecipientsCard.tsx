import './RecipientsCard.css';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { AudiencePreview } from '../../../../../api/campaigns';

type Props = {
  preview: AudiencePreview | undefined;
  unsaved: boolean;
  loading: boolean;
  stale: boolean;
  error: string | null;
};

export function RecipientsCard({ preview, unsaved, loading, stale, error }: Props) {
  if (unsaved) {
    return (
      <Typography variant="body2" className="recipients-card muted" data-testid="recipients-unsaved">
        Counted once the draft is saved.
      </Typography>
    );
  }
  if (error) {
    return (
      <Alert severity="error" className="recipients-card" data-testid="recipients-error">
        {error}
      </Alert>
    );
  }
  if (!preview) {
    return (
      <Stack className="recipients-card" role="status" aria-busy={loading} aria-label="Counting recipients">
        <Skeleton variant="text" width="40%" height={36} />
        <Skeleton variant="text" width="80%" />
        <Skeleton variant="text" width="70%" />
      </Stack>
    );
  }
  const count = Number(preview.count);
  const more = count - preview.sample.length;
  return (
    <Stack
      className={clsx('recipients-card', stale && 'stale')}
      aria-busy={stale}
      data-testid="recipients-card"
    >
      <Typography className="count">
        <Typography component="span" className="number" data-testid="recipients-count">
          {count}
        </Typography>{' '}
        {count === 1 ? 'pet owner' : 'pet owners'}
      </Typography>
      {count === 0 ? (
        <Typography variant="body2" className="muted">
          Nobody matches this audience.
        </Typography>
      ) : (
        <List dense disablePadding className="sample" aria-label="Some of the recipients">
          {preview.sample.map((person) => (
            <ListItem key={person.email} disableGutters data-testid="recipient-sample-item">
              <ListItemText primary={person.displayName} secondary={person.email} />
            </ListItem>
          ))}
          {more > 0 && (
            <ListItem disableGutters>
              <ListItemText secondary={`and ${more} more`} />
            </ListItem>
          )}
        </List>
      )}
    </Stack>
  );
}
