import './SettingsSection.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export type Props = {
  id: string;
  title: string;
  hideTitle?: boolean;
  actions?: ReactNode | undefined;
  className?: string | undefined;
  children: ReactNode;
};

export function SettingsSection({ id, title, hideTitle = false, actions, className, children }: Props) {
  return (
    <Paper
      variant="outlined"
      component="section"
      className={clsx('settings-section', className)}
      id={id}
      data-testid={`section-${id}`}
    >
      <Stack
        direction="row"
        className={clsx('head', hideTitle && 'untitled', hideTitle && !actions && 'bare')}
      >
        <Typography variant="h6" component="h2" className="title">
          {title}
        </Typography>
        {actions}
      </Stack>
      <Stack className="body">{children}</Stack>
    </Paper>
  );
}
