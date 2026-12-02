import './OverviewPanel.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export type Props = {
  title: string;
  aside?: ReactNode;
  className?: string;
  testId: string;
  children: ReactNode;
};

export function OverviewPanel({ title, aside, className, testId, children }: Props) {
  return (
    <Paper
      variant="outlined"
      component="section"
      className={clsx('overview-panel', className)}
      data-testid={testId}
    >
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {aside && (
          <Typography variant="body2" className="aside">
            {aside}
          </Typography>
        )}
      </Stack>
      {children}
    </Paper>
  );
}
