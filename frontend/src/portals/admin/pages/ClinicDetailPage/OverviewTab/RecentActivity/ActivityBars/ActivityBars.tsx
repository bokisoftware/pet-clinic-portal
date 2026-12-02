import './ActivityBars.css';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { StatusDot } from '../../../../../../../components/ui/StatusDot';
import type { Tone } from '../../../../../../../utils/status';

type ActivityRow = { id: string; label: string; count: number; tone?: Tone };

export type Props = { title: string; rows: ActivityRow[]; total: number; testId: string };

export function ActivityBars({ title, rows, total, testId }: Props) {
  return (
    <Stack className="activity-bars" data-testid={testId}>
      <Typography variant="subtitle2" component="h3" className="title">
        {title}
      </Typography>
      <List disablePadding>
        {rows.map((row) => (
          <ListItem key={row.id} disableGutters className="row" data-testid={`${testId}-row`}>
            {row.tone ? (
              <StatusDot label={row.label} tone={row.tone} className="label" />
            ) : (
              <Typography variant="body2" className="label" noWrap>
                {row.label}
              </Typography>
            )}
            <LinearProgress
              variant="determinate"
              value={(row.count / total) * 100}
              className={clsx('bar', row.tone ?? 'plain')}
              aria-label={`${row.label}: ${row.count}`}
            />
            <Typography variant="body2" className="count">
              {row.count}
            </Typography>
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}
