import './EmptyState.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

export type Props = { message: string; action?: ReactNode; testId?: string | undefined };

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
