import './InsightsCard.css';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import RefreshIcon from '@mui/icons-material/Refresh';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { InsightsBody } from './InsightsBody';
import type { Props } from './InsightsCard.types';

export function InsightsCard({
  insights,
  loading,
  error,
  regenerating,
  regenerateFailed,
  onRetry,
  onRegenerate,
  highlight,
  onSelect,
  onAsk,
  askDisabled,
}: Props) {
  const busy = loading || regenerating;
  return (
    <Paper variant="outlined" component="section" className="insights-card" data-testid="analytics-insights">
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2" className="title">
          <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
          AI analysis
        </Typography>
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={onRegenerate}
          disabled={busy}
          data-testid="analytics-insights-regenerate"
        >
          Regenerate
        </Button>
      </Stack>
      {busy && (
        <Stack className="loading" data-testid="analytics-insights-loading" aria-busy="true">
          <Skeleton variant="text" width="45%" />
          <Skeleton variant="text" />
          <Skeleton variant="text" width="40%" />
          <Skeleton variant="text" width="85%" />
        </Stack>
      )}
      {!busy && error && <ErrorState message="The analysis could not be written." onRetry={onRetry} />}
      {!busy && insights && (
        <InsightsBody
          insights={insights}
          regenerateFailed={regenerateFailed}
          highlight={highlight}
          onSelect={onSelect}
          onAsk={onAsk}
          askDisabled={askDisabled}
        />
      )}
    </Paper>
  );
}
