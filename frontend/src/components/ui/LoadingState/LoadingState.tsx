import './LoadingState.css';
import CircularProgress from '@mui/material/CircularProgress';
import type { Props } from './LoadingState.types';

export function LoadingState({ label = 'Loading' }: Props) {
  return (
    <div className="loading-state" role="status" aria-label={label} data-testid="loading-state">
      <CircularProgress size={28} />
    </div>
  );
}
