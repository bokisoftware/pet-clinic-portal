import './InsightsBody.css';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { StatusDot } from '../../../../../../components/ui/StatusDot';
import { TONE } from '../InsightsCard';
import type { AnalyticsInsights } from '../../../../../../api/generated';

export type Props = {
  insights: AnalyticsInsights;
  regenerateFailed: boolean;
  highlight: string | null;
  onSelect: (figure: string) => void;
  onAsk: (question: string) => void;
  askDisabled: boolean;
};

export function InsightsBody({ insights, regenerateFailed, highlight, onSelect, onAsk, askDisabled }: Props) {
  return (
    <div className="insights-body">
      {regenerateFailed && (
        <Typography variant="body2" className="note" data-testid="analytics-insights-regenerate-error">
          A new analysis could not be written; this is the earlier one.
        </Typography>
      )}
      {insights.findings.length === 0 && (
        <Typography variant="body2" className="note" data-testid="analytics-insights-empty">
          Nothing to analyse in this period.
        </Typography>
      )}
      {insights.findings.length > 0 && (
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
      {insights.writtenBy === 'rules' && insights.findings.length > 0 && (
        <Typography variant="body2" className="note" data-testid="analytics-insights-rules">
          The model was not available, so these points come straight from the figures.
        </Typography>
      )}
      {insights.followUps.length > 0 && (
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
    </div>
  );
}
