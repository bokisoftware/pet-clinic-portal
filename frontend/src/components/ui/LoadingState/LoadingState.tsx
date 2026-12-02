import './LoadingState.css';
import CircularProgress from '@mui/material/CircularProgress';

export type Props = { label?: string };

export function LoadingState({ label = 'Loading' }: Props) {
  return (
    <div className="loading-state" role="status" aria-label={label} data-testid="loading-state">
      <CircularProgress size={28} />
    </div>
  );
}
