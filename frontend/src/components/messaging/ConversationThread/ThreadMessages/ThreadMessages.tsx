import './ThreadMessages.css';
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { formatDateTime } from '../../../../lib/format';
import { MessageImage } from '../MessageImage';
import { seenMessageId } from '../ConversationThread.helpers';
import type { Props } from './ThreadMessages.types';

export function ThreadMessages({ detail, viewerIsClinic }: Props) {
  const id = detail.conversation.id;
  const end = useRef<HTMLDivElement | null>(null);
  const count = detail.messages.length;
  const seenId = seenMessageId(detail, viewerIsClinic);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [count, id]);

  return (
    <Stack className="thread-messages" aria-live="polite">
      {detail.messages.map((message) => {
        const own = message.author.fromClinic === viewerIsClinic;
        return (
          <Stack
            key={message.id}
            className={clsx('message', own ? 'own' : 'theirs')}
            data-testid="chat-message"
            data-own={own}
          >
            <Typography variant="caption" className="meta">
              {message.author.displayName} · {formatDateTime(message.createdAt)}
            </Typography>
            <Box className="bubble">
              {message.attachment && <MessageImage conversationId={id} attachment={message.attachment} />}
              {message.body && (
                <Typography variant="body2" className="text">
                  {message.body}
                </Typography>
              )}
            </Box>
            {message.id === seenId && (
              <Typography variant="caption" className="receipt" data-testid="read-receipt">
                Seen
              </Typography>
            )}
          </Stack>
        );
      })}
      <Box ref={end} className="end" />
    </Stack>
  );
}
