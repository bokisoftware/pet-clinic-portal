import { AiBadge } from '../../../../components/ai/AiBadge';
import './HistorySummary.css';
import Typography from '@mui/material/Typography';
import Skeleton from '@mui/material/Skeleton';
import Button from '@mui/material/Button';
import clsx from 'clsx';
import type { Props } from './HistorySummary.types';

export function HistorySummary({ lines, isPending, isError, onRetry, className }: Props) {
  return (
    <div className={clsx('history-summary', className)} data-testid="brief-synopsis">
      <Typography className="label" variant="caption">
        History
      </Typography>
      <AiBadge feature="patient_summary" className="mark" />
      {isPending && (
        <div aria-label="Loading the summary">
          <Skeleton variant="text" width="90%" />
          <Skeleton variant="text" width="70%" />
          <Skeleton variant="text" width="80%" />
        </div>
      )}
      {isError && (
        <div className="error">
          <Typography className="muted" variant="body2">
            The summary could not be written. Try again.
          </Typography>
          <Button size="small" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
      {lines && (
        <ul className="lines">
          {lines.map((line) => (
            <li key={line} data-testid="brief-synopsis-line">
              <Typography variant="body2">{line}</Typography>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
