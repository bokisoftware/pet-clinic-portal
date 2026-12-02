import { AiBadge } from '../../../../components/ui/AiBadge';
import './HistorySummary.css';
import Typography from '@mui/material/Typography';
import Skeleton from '@mui/material/Skeleton';
import Button from '@mui/material/Button';
import clsx from 'clsx';

export type Props = {
  lines: string[] | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  className?: string;
};

export function HistorySummary({ lines, isPending, isError, onRetry, className }: Props) {
  return (
    <div className={clsx('history-summary', className)} data-testid="brief-synopsis">
      <Typography className="label" variant="caption">
        History <AiBadge feature="patient_summary" />
      </Typography>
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
