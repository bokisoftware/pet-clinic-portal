import './StatusDot.css';
import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { Tone } from '../../../utils/status';

export type Props = { label: string; tone: Tone; testId?: string; className?: string };

export function StatusDot({ label, tone, testId, className }: Props) {
  return (
    <Stack direction="row" className={clsx('status-dot', tone, label === '' && 'bare', className)}>
      <Box component="span" className="dot" />
      <Typography component="span" variant="body2" className="text" data-testid={testId}>
        {label}
      </Typography>
    </Stack>
  );
}
