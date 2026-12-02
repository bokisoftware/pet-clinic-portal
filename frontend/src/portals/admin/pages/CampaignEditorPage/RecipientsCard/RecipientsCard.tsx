import './RecipientsCard.css';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { AudiencePreview } from '../../../../../api/generated';

export type Props = {
  preview: AudiencePreview | undefined;
  hint: string | null;
  loading: boolean;
  stale: boolean;
  error: string | null;
};

export function RecipientsCard({ preview, hint, loading, stale, error }: Props) {
  if (hint) {
    return (
      <Typography variant="body2" className="recipients-card muted" data-testid="recipients-hint">
        {hint}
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
  const count = preview.count;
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
        <Typography variant="body2" className="muted names" data-testid="recipients-names">
          {preview.sample.map((owner) => owner.displayName).join(', ')}
          {count > preview.sample.length && ` and ${count - preview.sample.length} more`}
        </Typography>
      )}
    </Stack>
  );
}
