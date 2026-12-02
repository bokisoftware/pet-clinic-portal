import './AnswerCard.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Collapse from '@mui/material/Collapse';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import clsx from 'clsx';
import { describe, toolLabel } from '../AnalyticsPage.helpers';
import type { AnalyticsEntry } from '../AnalyticsPage';

export type Props = { entry: AnalyticsEntry; clinicName: (id: string) => string | undefined };

export function AnswerCard({ entry, clinicName }: Props) {
  const [traceOpen, setTraceOpen] = useState(false);
  const toolCalls = entry.answer?.toolCalls ?? [];

  return (
    <Card className="answer-card" data-testid="analytics-entry">
      <Stack direction="row" className="head">
        <Typography variant="subtitle1" component="h2" className="question" data-testid="analytics-question">
          {entry.question}
        </Typography>
        <Typography variant="body2" className="scope">
          {entry.scope}
        </Typography>
      </Stack>
      {entry.answer ? (
        <Typography variant="body1" className="answer" data-testid="analytics-answer">
          {entry.answer.answer}
        </Typography>
      ) : (
        <LinearProgress className="progress" aria-label="Loading answer" />
      )}
      {toolCalls.length > 0 && (
        <Stack className="trace">
          <Button
            size="small"
            className={clsx('trace-toggle', traceOpen && 'open')}
            endIcon={<ExpandMoreIcon />}
            onClick={() => setTraceOpen((open) => !open)}
            aria-expanded={traceOpen}
            data-testid="analytics-trace-toggle"
          >
            {toolCalls.length === 1 ? '1 lookup' : `${toolCalls.length} lookups`}
          </Button>
          <Collapse in={traceOpen}>
            <List disablePadding className="tool-list">
              {toolCalls.map((call, index) => (
                <ListItem key={index} disableGutters className="tool" data-testid="analytics-tool-call">
                  <Typography variant="body2" className="tool-name">
                    {toolLabel(call.name)}
                  </Typography>
                  <Typography variant="body2" className="tool-args">
                    {describe(call.arguments, clinicName) || 'no filters'}
                  </Typography>
                  <Typography variant="body2" className="tool-result">
                    {describe(call.result, clinicName)}
                  </Typography>
                </ListItem>
              ))}
            </List>
          </Collapse>
        </Stack>
      )}
    </Card>
  );
}
