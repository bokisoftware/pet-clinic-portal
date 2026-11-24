import './MessagingWorkspace.css';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import clsx from 'clsx';
import { EmptyState } from '../../ui/EmptyState';
import { usePhone } from '../../../lib/usePhone';
import type { Props } from './MessagingWorkspace.types';

export function MessagingWorkspace({ toolbar, list, thread }: Props) {
  const phone = usePhone();
  if (phone && thread) return <Stack className="messaging-workspace phone">{thread}</Stack>;
  return (
    <Stack className={clsx('messaging-workspace', phone ? 'phone' : 'fill')}>
      {toolbar && (
        <Stack direction="row" className="toolbar">
          {toolbar}
        </Stack>
      )}
      <Stack direction="row" className="panes">
        <Paper variant="outlined" className="list-pane">
          {list}
        </Paper>
        {!phone && (
          <Stack className="thread-pane">
            {thread ?? (
              <Paper variant="outlined" className="placeholder">
                <EmptyState message="Choose a conversation" testId="no-conversation-selected" />
              </Paper>
            )}
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}
