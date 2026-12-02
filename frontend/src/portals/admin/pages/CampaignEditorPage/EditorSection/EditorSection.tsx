import './EditorSection.css';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import type { ReactNode } from 'react';

export type Props = {
  id: string;
  title: string;
  flat: boolean;
  actions?: ReactNode | undefined;
  children: ReactNode;
};

export function EditorSection({ id, title, flat, actions, children }: Props) {
  if (!flat)
    return (
      <SettingsSection id={id} title={title} actions={actions}>
        {children}
      </SettingsSection>
    );
  return (
    <Stack component="section" className="editor-section" id={id} data-testid={`section-${id}`}>
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {actions}
      </Stack>
      <Stack className="body">{children}</Stack>
    </Stack>
  );
}
