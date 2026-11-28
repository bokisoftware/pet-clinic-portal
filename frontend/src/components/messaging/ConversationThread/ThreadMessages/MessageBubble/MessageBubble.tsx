import './MessageBubble.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import MoreIcon from '@mui/icons-material/MoreHoriz';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  deleteMessageMutation,
  editMessageMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { errorMessage } from '../../../../../api/problems';
import { when } from '../../../ConversationList/ConversationList.helpers';
import { RECEIPT_LABEL } from '../../ConversationThread.constants';
import { MessageImage } from '../../MessageImage';
import type { Props } from './MessageBubble.types';

export function MessageBubble({ conversationId, message, own, showAuthor, receipt, now }: Props) {
  const edit = useMutation(editMessageMutation());
  const remove = useMutation(deleteMessageMutation());
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const path = { id: conversationId, messageId: message.id };
  const changeable = own && !message.deleted && Date.parse(message.editableUntil) > now;
  const failure = edit.error ?? remove.error;

  function save() {
    const body = (draft ?? '').trim();
    if (!body) return;
    edit.mutate({ path, body: { body } }, { onSuccess: () => setDraft(null) });
  }

  return (
    <Stack
      className={clsx('message-bubble', own ? 'own' : 'theirs')}
      data-testid="chat-message"
      data-own={own}
    >
      <Typography variant="caption" className="meta">
        {showAuthor && `${message.author.displayName} · `}
        {when(message.createdAt)}
        {message.editedAt && !message.deleted && ' · edited'}
      </Typography>
      <Stack direction="row" className="row">
        {changeable && draft === null && (
          <IconButton
            size="small"
            aria-label="Message actions"
            onClick={(event) => setAnchor(event.currentTarget)}
            data-testid="message-actions-button"
          >
            <MoreIcon fontSize="small" />
          </IconButton>
        )}
        <Box className="bubble">
          {message.deleted && (
            <Typography variant="body2" className="deleted" data-testid="message-deleted">
              Message deleted
            </Typography>
          )}
          {message.attachment && (
            <MessageImage conversationId={conversationId} attachment={message.attachment} />
          )}
          {draft !== null && (
            <div className="edit">
              <TextField
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                multiline
                autoFocus
                hiddenLabel
                slotProps={{
                  htmlInput: { 'aria-label': 'Edit message', 'data-testid': 'edit-message-input' },
                }}
              />
              <Stack direction="row" className="edit-actions">
                <Button size="small" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  disabled={edit.isPending}
                  onClick={save}
                  data-testid="save-message-button"
                >
                  Save
                </Button>
              </Stack>
            </div>
          )}
          {draft === null && message.body && (
            <Typography variant="body2" className="text">
              {message.body}
            </Typography>
          )}
        </Box>
      </Stack>
      {failure && (
        <Typography variant="caption" color="error" data-testid="message-error">
          {errorMessage(failure, 'That did not work. Try again.')}
        </Typography>
      )}
      {receipt && (
        <Typography variant="caption" className="receipt" data-testid="read-receipt" data-state={receipt}>
          {RECEIPT_LABEL[receipt]}
        </Typography>
      )}
      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        {message.body && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              setDraft(message.body);
            }}
            data-testid="edit-message"
          >
            Edit
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setAnchor(null);
            remove.mutate({ path });
          }}
          data-testid="delete-message"
        >
          Delete
        </MenuItem>
      </Menu>
    </Stack>
  );
}
