import { AiBadge } from '../../../../../components/ui/AiBadge';
import './InsightsCard.css';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import RefreshIcon from '@mui/icons-material/Refresh';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { InsightsBody } from './InsightsBody';
import type { AnalyticsInsights } from '../../../../../api/generated';

export const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

export type Props = {
  insights: AnalyticsInsights | undefined;
  loading: boolean;
  error: boolean;
  regenerating: boolean;
  regenerateFailed: boolean;
  onRetry: () => void;
  onRegenerate: () => void;
  highlight: string | null;
  onSelect: (figure: string) => void;
  onAsk: (question: string) => void;
  askDisabled: boolean;
};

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
          What changed <AiBadge feature="analytics_insights" />
        </Typography>
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={onRegenerate}
          disabled={busy}
          data-testid="analytics-insights-regenerate"
        >
          Rewrite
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
