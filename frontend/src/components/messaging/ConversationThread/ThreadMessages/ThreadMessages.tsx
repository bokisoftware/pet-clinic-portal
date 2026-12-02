import './ThreadMessages.css';
import { Fragment, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PAGE } from '../ConversationThread';
import { dayLabel, receiptOf } from '../ConversationThread';
import { MessageBubble } from './MessageBubble';
import type { ConversationDetail } from '../../../../api/generated';

export type Props = { detail: ConversationDetail; viewerIsClinic: boolean };

export function ThreadMessages({ detail, viewerIsClinic }: Props) {
  const id = detail.conversation.id;
  const end = useRef<HTMLDivElement | null>(null);
  const count = detail.messages.length;
  const receipt = receiptOf(detail, viewerIsClinic);
  const [now] = useState(() => Date.now());
  const [shown, setShown] = useState(PAGE);
  const first = Math.max(0, count - shown);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [count, id]);

  return (
    <Stack className="thread-messages" aria-live="polite">
      {first > 0 && (
        <Button
          className="earlier"
          size="small"
          onClick={() => setShown(shown + PAGE)}
          data-testid="thread-earlier"
        >
          Earlier messages
        </Button>
      )}
      {detail.messages.map((message, index) => {
        if (index < first) return null;
        const own = message.author.fromClinic === viewerIsClinic;
        const previous = detail.messages[index - 1];
        const day = dayLabel(message.createdAt);
        const newDay = previous === undefined || dayLabel(previous.createdAt) !== day;
        return (
          <Fragment key={message.id}>
            {newDay && (
              <Typography variant="caption" className="day" role="separator" data-testid="thread-day">
                {day}
              </Typography>
            )}
            <MessageBubble
              conversationId={id}
              message={message}
              own={own}
              showAuthor={!own && previous?.author.id !== message.author.id}
              receipt={receipt?.messageId === message.id ? receipt.state : null}
              now={now}
            />
          </Fragment>
        );
      })}
      <Box ref={end} className="end" />
    </Stack>
  );
}
