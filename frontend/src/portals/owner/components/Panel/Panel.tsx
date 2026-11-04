import './Panel.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { Props } from './Panel.types';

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
