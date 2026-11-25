import './TourTask.css';
import Typography from '@mui/material/Typography';
import DoneIcon from '@mui/icons-material/CheckCircle';
import clsx from 'clsx';
import type { Props } from './TourTask.types';

export function TourTask({ done }: Props) {
  return (
    <Typography variant="caption" className={clsx('tour-task', done && 'done')} role="status">
      {done ? (
        <>
          <DoneIcon fontSize="inherit" /> Done
        </>
      ) : (
        'Do it on the page. This step ticks itself off.'
      )}
    </Typography>
  );
}
