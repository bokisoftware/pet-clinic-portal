import './ThreadMessages.css';
import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { receiptOf } from '../ConversationThread.helpers';
import { MessageBubble } from './MessageBubble';
import type { Props } from './ThreadMessages.types';

export function ThreadMessages({ detail, viewerIsClinic }: Props) {
  const id = detail.conversation.id;
  const end = useRef<HTMLDivElement | null>(null);
  const count = detail.messages.length;
  const receipt = receiptOf(detail, viewerIsClinic);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [count, id]);

  return (
    <Stack className="thread-messages" aria-live="polite">
      {detail.messages.map((message, index) => {
        const own = message.author.fromClinic === viewerIsClinic;
        const previous = detail.messages[index - 1];
        return (
          <MessageBubble
            key={message.id}
            conversationId={id}
            message={message}
            own={own}
            showAuthor={!own && previous?.author.id !== message.author.id}
            receipt={receipt?.messageId === message.id ? receipt.state : null}
            now={now}
          />
        );
      })}
      <Box ref={end} className="end" />
    </Stack>
  );
}
