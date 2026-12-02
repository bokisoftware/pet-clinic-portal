import clsx from 'clsx';
import './ObjectHeader.css';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Link as RouterLink } from 'react-router';
import type { ReactNode } from 'react';

export type ObjectFact = {
  label: string;
  value: ReactNode;
  testId?: string | undefined;
  mono?: boolean | undefined;
};

export type Props = {
  avatar?: ReactNode | undefined;
  title: ReactNode;
  badges?: ReactNode | undefined;
  summary?: ReactNode | undefined;
  facts?: ObjectFact[] | undefined;
  actions?: ReactNode | undefined;
  back?: { to: string; label: string; testId?: string | undefined } | undefined;
  tabs?: ReactNode | undefined;
  testId?: string | undefined;
};

export function ObjectHeader({ avatar, title, badges, summary, facts, actions, back, tabs, testId }: Props) {
  return (
    <Paper variant="outlined" className="object-header" data-testid={testId}>
      {back && (
        <Link className="back" component={RouterLink} to={back.to} data-testid={back.testId}>
          <ArrowBackIcon fontSize="inherit" />
          {back.label}
        </Link>
      )}
      <Stack direction="row" className="identity">
        {avatar}
        <Stack className="names">
          <Stack direction="row" className="title-row">
            <Typography variant="h4" component="h1" className="title">
              {title}
            </Typography>
            {badges}
          </Stack>
          {summary && (
            <Typography variant="body1" className="summary" data-testid="object-summary">
              {summary}
            </Typography>
          )}
          {facts && facts.length > 0 && (
            <Stack direction="row" component="dl" className="facts">
              {facts.map((fact) => (
                <Stack key={fact.label} className="fact">
                  <Typography component="dt" variant="caption" className="fact-label">
                    {fact.label}
                  </Typography>
                  <Typography
                    component="dd"
                    variant="body2"
                    className={clsx('fact-value', fact.mono && 'mono')}
                    data-testid={fact.testId}
                  >
                    {fact.value}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>
        {actions && (
          <Stack direction="row" className="actions">
            {actions}
          </Stack>
        )}
      </Stack>
      {tabs}
    </Paper>
  );
}
