import './ChatPanel.css';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import SendIcon from '@mui/icons-material/ArrowUpward';
import clsx from 'clsx';
import type { ChatMessage } from '../../../../../api/hooks/useAssistant';
import type { AssistantAnswer } from '../../../../../api/types';
import { LoadingState } from '../../../../../components/LoadingState';
import { StatusDot } from '../../../../../components/StatusDot';
import { urgencyTone } from '../../../../../lib/status';
import { CitationList } from '../CitationList';

export type { ChatMessage };

type Props = {
  petName: string;
  recordsHref?: string | undefined;
  messages: ChatMessage[];
  busy: boolean;
  loading?: boolean | undefined;
  error: string | null;
  onAsk: (question: string) => void;
  onBook: (reply: AssistantAnswer) => void;
};

const URGENCY_LABEL = { routine: 'Routine visit', soon: 'See a vet soon', urgent: 'Urgent' } as const;

function suggestionsFor(petName: string): string[] {
  return [
    `Is ${petName} due for any vaccinations?`,
    `How much exercise does ${petName} need?`,
    `What should I watch for after ${petName}'s last visit?`,
  ];
}

export function ChatPanel({
  petName,
  recordsHref,
  messages,
  busy,
  loading = false,
  error,
  onAsk,
  onBook,
}: Props) {
  const [question, setQuestion] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' });
  }, [messages.length, busy]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    onAsk(trimmed);
    setQuestion('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send(question);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send(question);
    }
  }

  return (
    <Stack className="chat-panel" data-testid="chat-panel">
      <Stack className="messages" data-testid="assistant-messages">
        {loading && <LoadingState label="Loading the chat" />}
        {messages.length === 0 && !busy && !loading && (
          <Stack className="suggestions">
            {suggestionsFor(petName).map((suggestion) => (
              <Chip
                key={suggestion}
                className="suggestion"
                label={suggestion}
                variant="outlined"
                onClick={() => send(suggestion)}
                data-testid="assistant-suggestion"
              />
            ))}
          </Stack>
        )}
        {messages.map((message, index) => (
          <Stack
            key={`${index}-${message.role}`}
            className={clsx('message', message.role)}
            data-testid="assistant-message"
            data-role={message.role}
          >
            {message.role === 'user' ? (
              <Typography variant="body1" data-testid="assistant-question">
                {message.text}
              </Typography>
            ) : (
              <>
                <Typography variant="body1" data-testid="assistant-answer">
                  {message.reply.answer}
                </Typography>
                <CitationList citations={message.reply.citations} recordsHref={recordsHref} />
                {message.reply.suggestedAppointment && (
                  <Stack direction="row" className="booking">
                    <StatusDot
                      label={URGENCY_LABEL[message.reply.suggestedAppointment.urgency]}
                      tone={urgencyTone(message.reply.suggestedAppointment.urgency)}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => onBook(message.reply)}
                      data-testid="book-suggested-button"
                    >
                      Book a visit
                    </Button>
                  </Stack>
                )}
              </>
            )}
          </Stack>
        ))}
        {busy && (
          <Stack
            direction="row"
            className="message assistant thinking"
            data-testid="assistant-thinking"
            aria-label="Thinking"
          >
            <Box component="span" className="dot" />
            <Box component="span" className="dot" />
            <Box component="span" className="dot" />
          </Stack>
        )}
        <Box ref={endRef} />
      </Stack>
      {error && (
        <Alert severity="error" data-testid="assistant-error">
          {error}
        </Alert>
      )}
      <Box component="form" className="composer" onSubmit={submit}>
        <TextField
          className="input"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={`Ask about ${petName}`}
          fullWidth
          hiddenLabel
          multiline
          maxRows={5}
          slotProps={{
            htmlInput: {
              'data-testid': 'assistant-question-input',
              maxLength: 1000,
              'aria-label': 'Question',
            },
          }}
        />
        <IconButton
          className="send"
          type="submit"
          aria-label="Send"
          disabled={busy || !question.trim()}
          data-testid="assistant-send-button"
        >
          <SendIcon />
        </IconButton>
      </Box>
    </Stack>
  );
}
