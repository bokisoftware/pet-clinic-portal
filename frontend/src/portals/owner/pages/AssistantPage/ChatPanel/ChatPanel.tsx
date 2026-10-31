import './ChatPanel.css'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'
import Alert from '@mui/material/Alert'
import SendIcon from '@mui/icons-material/Send'
import clsx from 'clsx'
import type { ChatMessage } from '../../../../../api/hooks/useAssistant'
import type { AssistantReply } from '../../../../../api/types'
import { CitationList } from '../CitationList'

export type { ChatMessage }

type Props = {
  petName: string
  messages: ChatMessage[]
  busy: boolean
  error: string | null
  onAsk: (question: string) => void
  onBook: (reply: AssistantReply) => void
}

const URGENCY_LABEL = { routine: 'Routine visit', soon: 'See a vet soon', urgent: 'Urgent' } as const

function suggestionsFor(petName: string): string[] {
  return [
    `Is ${petName} due for any vaccinations?`,
    `How much exercise does ${petName} need?`,
    `What should I watch for after ${petName}'s last visit?`,
  ]
}

export function ChatPanel({ petName, messages, busy, error, onAsk, onBook }: Props) {
  const [question, setQuestion] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' })
  }, [messages.length, busy])

  function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    onAsk(trimmed)
    setQuestion('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    send(question)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send(question)
    }
  }

  return (
    <div className="chat-panel" data-testid="chat-panel">
      <div className="messages" data-testid="assistant-messages">
        {messages.length === 0 && !busy && (
          <div className="suggestions">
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
          </div>
        )}
        {messages.map((message) => (
          <div
            key={message.id}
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
                <CitationList citations={message.reply.citations} />
                {message.reply.suggestedAppointment && (
                  <div className="booking">
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => onBook(message.reply)}
                      data-testid="book-suggested-button"
                    >
                      Book a visit
                    </Button>
                    <Typography
                      variant="caption"
                      className={clsx('urgency', message.reply.suggestedAppointment.urgency)}
                    >
                      {URGENCY_LABEL[message.reply.suggestedAppointment.urgency]}
                    </Typography>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
        {busy && (
          <div className="message assistant thinking" data-testid="assistant-thinking" aria-label="Thinking">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
          </div>
        )}
        <div ref={endRef} />
      </div>
      {error && (
        <Alert severity="error" data-testid="assistant-error">
          {error}
        </Alert>
      )}
      <form className="composer" onSubmit={submit}>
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
          color="primary"
          aria-label="Send"
          disabled={busy || !question.trim()}
          data-testid="assistant-send-button"
        >
          <SendIcon />
        </IconButton>
      </form>
    </div>
  )
}
