import './ConversationList.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import { urgencyTone } from '../../../lib/status';
import { EmptyState } from '../../ui/EmptyState';
import { StatusDot } from '../../ui/StatusDot';
import type { Props } from './ConversationList.types';
import { SEARCH_FROM } from './ConversationList.constants';
import { matching, when } from './ConversationList.helpers';

export function ConversationList({ conversations, selectedId, hrefFor, counterpartOf, emptyMessage }: Props) {
  const [query, setQuery] = useState('');
  if (conversations.length === 0)
    return <EmptyState message={emptyMessage} testId="conversation-list-empty" />;
  const searchable = conversations.length > SEARCH_FROM;
  const visible = matching(conversations, query, counterpartOf);
  return (
    <>
      {searchable && (
        <TextField
          className="conversation-search"
          size="small"
          hiddenLabel
          placeholder="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          slotProps={{
            htmlInput: { 'aria-label': 'Search conversations', 'data-testid': 'conversation-search' },
          }}
        />
      )}
      {visible.length === 0 && <EmptyState message="No conversation matches" />}
      <List
        className="conversation-list"
        disablePadding
        aria-label="Conversations"
        data-testid="conversation-list"
      >
        {visible.map((conversation) => (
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
    </>
  );
}
