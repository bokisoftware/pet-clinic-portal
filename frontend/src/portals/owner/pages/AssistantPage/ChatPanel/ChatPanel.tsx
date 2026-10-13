import './ChatPanel.css'
import { useState, type FormEvent } from 'react'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Alert from '@mui/material/Alert'
import clsx from 'clsx'
import type { AssistantReply } from '../../../../../api/types'
import { CitationList } from '../CitationList'

export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: AssistantReply }

type Props = {
  messages: ChatMessage[]
  busy: boolean
  error: string | null
  onAsk: (question: string) => void
  onBook: (reply: AssistantReply) => void
}

export function ChatPanel({ messages, busy, error, onAsk, onBook }: Props) {
  const [question, setQuestion] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const q = question.trim()
    if (!q || busy) return
    onAsk(q)
    setQuestion('')
  }

  return (
    <div className="chat-panel" data-testid="chat-panel">
      <div className="messages" data-testid="assistant-messages">
        {messages.length === 0 && (
          <Typography className="empty" variant="body2" data-testid="assistant-empty">
            Ask about your pet's records, vaccinations or care. Answers come from the clinic's knowledge and
            your pet's file.
          </Typography>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={clsx('message', m.role)}
            data-testid="assistant-message"
            data-role={m.role}
          >
            {m.role === 'user' ? (
              <Typography variant="body1" data-testid="assistant-question">
                {m.text}
              </Typography>
            ) : (
              <>
                <Typography variant="body1" data-testid="assistant-answer">
                  {m.reply.answer}
                </Typography>
                <CitationList citations={m.reply.citations} />
                {m.reply.suggestedAppointment && (
                  <Button
                    className="book"
                    size="small"
                    variant="contained"
                    onClick={() => onBook(m.reply)}
                    data-testid="book-suggested-button"
                  >
                    Book this ({m.reply.suggestedAppointment.urgency},{' '}
                    {m.reply.suggestedAppointment.durationMinutes} min)
                  </Button>
                )}
              </>
            )}
          </div>
        ))}
        {busy && (
          <Typography className="thinking" variant="body2" data-testid="assistant-thinking">
            Thinking…
          </Typography>
        )}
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
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question"
          fullWidth
          size="small"
          disabled={busy}
          slotProps={{ htmlInput: { 'data-testid': 'assistant-question-input', maxLength: 1000 } }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={busy || !question.trim()}
          data-testid="assistant-send-button"
        >
          Ask
        </Button>
      </form>
    </div>
  )
}
