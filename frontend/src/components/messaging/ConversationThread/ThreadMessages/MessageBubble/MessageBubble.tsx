import './MessageBubble.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import MoreIcon from '@mui/icons-material/MoreHoriz';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  deleteMessageMutation,
  editMessageMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { errorMessage } from '../../../../../api/problems';
import { RECEIPT_LABEL } from '../../ConversationThread.constants';
import { MessageImage } from '../../MessageImage';
import { metaLine } from './MessageBubble.helpers';
import { MessageEditor } from './MessageEditor';
import { MessageMenu } from './MessageMenu';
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
        {metaLine(message, showAuthor)}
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
            <MessageEditor
              value={draft}
              busy={edit.isPending}
              onChange={setDraft}
              onCancel={() => setDraft(null)}
              onSave={save}
            />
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
      <MessageMenu
        anchor={anchor}
        canEdit={message.body !== ''}
        onClose={() => setAnchor(null)}
        onEdit={() => setDraft(message.body)}
        onDelete={() => remove.mutate({ path })}
      />
    </Stack>
  );
}
