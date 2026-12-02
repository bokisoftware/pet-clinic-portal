import './ErrorState.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';

export type Props = { message: string; onRetry?: () => void };

export function ErrorState({ message, onRetry }: Props) {
  return (
    <div className="error-state" data-testid="error-state">
      <Alert
        severity="error"
        action={
          onRetry ? (
            <Button color="inherit" size="small" onClick={onRetry} data-testid="retry-button">
              Retry
            </Button>
          ) : undefined
        }
      >
        {message}
      </Alert>
    </div>
  );
}
