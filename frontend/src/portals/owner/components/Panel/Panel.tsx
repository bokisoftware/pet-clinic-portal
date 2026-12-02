import './Panel.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export type Props = {
  title: string;
  action?: ReactNode;
  testId?: string;
  className?: string;
  children: ReactNode;
};

export function Panel({ title, action, testId, className, children }: Props) {
  return (
    <Paper variant="outlined" component="section" className={clsx('panel', className)} data-testid={testId}>
      <Stack direction="row" className="panel-head">
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {action}
      </Stack>
      <Stack className="panel-body">{children}</Stack>
    </Paper>
  );
}
