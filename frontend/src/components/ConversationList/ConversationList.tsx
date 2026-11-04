import './ConversationList.css';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import { dateIsoIn, formatTime } from '../../lib/format';
import type { Conversation } from '../../api/generated/portal';
import { dateTimeFormat, displayZone } from '../../lib/regional';
import { urgencyTone } from '../../lib/status';
import { EmptyState } from '../EmptyState';
import { StatusDot } from '../StatusDot';

type Props = {
  conversations: Conversation[];
  selectedId: string | undefined;
  hrefFor: (conversation: Conversation) => string;
  counterpartOf: (conversation: Conversation) => string;
  emptyMessage: string;
};

function when(iso: string): string {
  const today = dateIsoIn(new Date().toISOString());
  return dateIsoIn(iso) === today
    ? formatTime(iso)
    : dateTimeFormat({ day: 'numeric', month: 'short', timeZone: displayZone(undefined) }).format(
        new Date(iso),
      );
}

export function ConversationList({ conversations, selectedId, hrefFor, counterpartOf, emptyMessage }: Props) {
  if (conversations.length === 0)
    return <EmptyState message={emptyMessage} testId="conversation-list-empty" />;
  return (
    <List
      className="conversation-list"
      disablePadding
      aria-label="Conversations"
      data-testid="conversation-list"
    >
      {conversations.map((conversation) => (
        <ListItem key={conversation.id} disablePadding>
          <ListItemButton
            component={RouterLink}
            to={hrefFor(conversation)}
            selected={conversation.id === selectedId}
            className={clsx('row', conversation.unread && 'unread')}
            data-testid="conversation-item"
            data-unread={conversation.unread}
          >
            <Stack className="body">
              <Stack direction="row" className="top">
                <Typography variant="body2" className="counterpart" noWrap>
                  {counterpartOf(conversation)}
                </Typography>
                <Typography variant="caption" className="when">
                  {when(conversation.lastMessageAt)}
                </Typography>
              </Stack>
              <Typography variant="body2" className="subject" noWrap>
                {conversation.subject}
                {conversation.pet && (
                  <Typography component="span" variant="body2" className="pet">
                    {' · '}
                    {conversation.pet.name}
                  </Typography>
                )}
              </Typography>
              <Stack direction="row" className="bottom">
                <Typography variant="body2" className="preview" noWrap>
                  {conversation.lastMessagePreview}
                </Typography>
                {conversation.triage && (
                  <StatusDot
                    label={conversation.triage.urgency}
                    tone={urgencyTone(conversation.triage.urgency)}
                    className="urgency"
                    testId="conversation-urgency"
                  />
                )}
              </Stack>
            </Stack>
            {conversation.unread && <Box component="span" className="dot" aria-label="Unread" />}
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );
}
