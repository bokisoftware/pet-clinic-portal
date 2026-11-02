import './HistorySummary.css';
import Typography from '@mui/material/Typography';
import Skeleton from '@mui/material/Skeleton';
import Button from '@mui/material/Button';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import clsx from 'clsx';

type Props = {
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
        <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
        History
      </Typography>
      {isPending && (
        <div aria-label="Summarising history">
          <Skeleton variant="text" width="90%" />
          <Skeleton variant="text" width="70%" />
          <Skeleton variant="text" width="80%" />
        </div>
      )}
      {isError && (
        <div className="error">
          <Typography className="muted" variant="body2">
            The summary is unavailable.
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
