import './EmptyState.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Props } from './EmptyState.types';

export function EmptyState({ message, action, testId }: Props) {
  return (
    <Stack className="empty-state" data-testid={testId}>
      <Typography variant="body2" className="message">
        {message}
      </Typography>
      {action}
    </Stack>
  );
}
