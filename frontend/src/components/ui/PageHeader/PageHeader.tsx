import './PageHeader.css';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Link as RouterLink } from 'react-router';
import type { ReactNode } from 'react';

export type Props = {
  title: ReactNode;
  back?: { to: string; label: string; testId?: string | undefined } | undefined;
  actions?: ReactNode | undefined;
  children?: ReactNode | undefined;
  testId?: string | undefined;
};

export function PageHeader({ title, back, actions, children, testId }: Props) {
  return (
    <Stack className="page-header" data-testid={testId}>
      {back && (
        <Link className="back" component={RouterLink} to={back.to} data-testid={back.testId}>
          <ArrowBackIcon fontSize="inherit" />
          {back.label}
        </Link>
      )}
      <Stack direction="row" className="row">
        <Typography variant="h4" component="h1" className="title">
          {title}
        </Typography>
        {actions && (
          <Stack direction="row" className="actions">
            {actions}
          </Stack>
        )}
      </Stack>
      {children}
    </Stack>
  );
}
