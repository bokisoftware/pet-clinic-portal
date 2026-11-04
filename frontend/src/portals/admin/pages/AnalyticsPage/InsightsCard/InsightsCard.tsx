import './InsightsCard.css';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import RefreshIcon from '@mui/icons-material/Refresh';
import clsx from 'clsx';
import type { AnalyticsInsights } from '../../../../../api/generated/portal';
import { ErrorState } from '../../../../../components/ErrorState';
import { StatusDot } from '../../../../../components/StatusDot';

const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

type Props = {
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
      {!busy && regenerateFailed && insights && (
        <Typography variant="body2" className="note" data-testid="analytics-insights-regenerate-error">
          A new analysis could not be written; this is the earlier one.
        </Typography>
      )}
      {!busy && insights && insights.findings.length === 0 && (
        <Typography variant="body2" className="note" data-testid="analytics-insights-empty">
          Nothing to analyse in this period.
        </Typography>
      )}
      {!busy && insights && insights.findings.length > 0 && (
        <List disablePadding className="findings">
          {insights.findings.map((finding) => (
            <ListItem key={`${finding.figure}:${finding.headline}`} disablePadding className="finding-item">
              <ListItemButton
                className={clsx('finding', highlight === finding.figure && 'selected')}
                selected={highlight === finding.figure}
                onClick={() => onSelect(finding.figure)}
                data-testid="analytics-finding"
                data-figure={finding.figure}
              >
                <StatusDot label="" tone={TONE[finding.tone]} className="marker" />
                <Stack className="body">
                  <Typography variant="subtitle2" component="h3">
                    {finding.headline}
                  </Typography>
                  <Typography variant="body2" className="text">
                    {finding.text}
                  </Typography>
                </Stack>
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}
      {!busy && insights && insights.writtenBy === 'rules' && insights.findings.length > 0 && (
        <Typography variant="body2" className="note" data-testid="analytics-insights-rules">
          The model was not available, so these points come straight from the figures.
        </Typography>
      )}
      {!busy && insights && insights.followUps.length > 0 && (
        <Stack direction="row" className="follow-ups">
          {insights.followUps.map((question) => (
            <Chip
              key={question}
              label={question}
              size="small"
              variant="outlined"
              disabled={askDisabled}
              onClick={() => onAsk(question)}
              data-testid="analytics-follow-up"
            />
          ))}
        </Stack>
      )}
    </Paper>
  );
}
