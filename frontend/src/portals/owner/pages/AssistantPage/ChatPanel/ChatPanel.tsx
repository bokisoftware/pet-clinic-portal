import './ChatPanel.css';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import SendIcon from '@mui/icons-material/ArrowUpward';
import clsx from 'clsx';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { urgencyTone } from '../../../../../utils/status';
import { ChatWelcome } from '../ChatWelcome';
import { CitationList } from '../CitationList';
import type { ReactNode } from 'react';
import type { ChatMessage, ChatReply } from '../AssistantPage';

const URGENCY_LABEL = { routine: 'Routine visit', soon: 'See a vet soon', urgent: 'Urgent' } as const;

export function suggestionsFor(petName: string | undefined): string[] {
  if (!petName)
    return [
      'Which vaccinations does a dog need each year?',
      'How do I keep ticks and fleas away?',
      'Which foods are poisonous to pets?',
    ];
  return [
    `Is ${petName} due for any vaccinations?`,
    `How much exercise does ${petName} need?`,
    `What should I watch for after ${petName}'s last visit?`,
  ];
}

export type Props = {
  petName?: string | undefined;
  picker?: ReactNode | undefined;
  recordsHref?: string | undefined;
  messages: ChatMessage[];
  busy: boolean;
  loading?: boolean | undefined;
  error: string | null;
  notice?: ReactNode | undefined;
  onAsk: (question: string) => void;
  onBook: (reply: ChatReply) => void;
};

export function ChatPanel({
  petName,
  picker,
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
      {picker && (
        <Stack direction="row" className="about">
          {picker}
        </Stack>
      )}
      <Stack className="messages" data-testid="assistant-messages">
        {loading && <LoadingState label="Loading the chat" />}
        {messages.length === 0 && !busy && !loading && <ChatWelcome petName={petName} onPick={send} />}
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
                      Book visit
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
          placeholder={petName ? `Ask about ${petName}` : 'Ask anything'}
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
