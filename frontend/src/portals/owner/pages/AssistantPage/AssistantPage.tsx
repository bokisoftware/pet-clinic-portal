import './AssistantPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../../../../api/client'
import { useAskAssistant, type ChatMessage } from '../../../../api/hooks/useAssistant'
import { usePets } from '../../../../api/hooks/usePets'
import type { AssistantReply } from '../../../../api/types'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { ChatPanel } from './ChatPanel'

// Owner assistant (section 7): one pet at a time; the API grounds every answer in that pet's scope.
export function AssistantPage() {
  const { clinicSlug = '' } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const pets = usePets()
  const [petId, setPetId] = useState(search.get('petId') ?? '')
  const chosen = petId || pets.data?.[0]?.id || ''
  const ask = useAskAssistant(chosen)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [error, setError] = useState<string | null>(null)

  async function onAsk(question: string) {
    setError(null)
    setMessages((m) => [...m, { id: `${Date.now()}-q`, role: 'user', text: question }])
    try {
      const reply = await ask.mutateAsync(question)
      setMessages((m) => [...m, { id: `${Date.now()}-a`, role: 'assistant', reply }])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The assistant is unavailable. Try again.')
    }
  }

  function onBook(reply: AssistantReply) {
    const duration = reply.suggestedAppointment?.durationMinutes ?? 30
    void navigate(`/c/${clinicSlug}/owner/appointments/new?petId=${chosen}&duration=${duration}`)
  }

  return (
    <section className="assistant-page" data-testid="assistant-page">
      <div className="header">
        <Typography variant="h4" component="h2">
          Assistant
        </Typography>
        {pets.isSuccess && pets.data.length > 0 && (
          <TextField
            select
            size="small"
            label="Pet"
            value={chosen}
            onChange={(e) => {
              setPetId(e.target.value)
              setMessages([])
            }}
            slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'assistant-pet-select' } }}
          >
            {pets.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </TextField>
        )}
      </div>
      {pets.isPending && <LoadingState label="Loading pets" />}
      {pets.isError && (
        <ErrorState message="Your pets could not be loaded." onRetry={() => void pets.refetch()} />
      )}
      {pets.isSuccess && pets.data.length === 0 && (
        <Typography className="hint" variant="body2">
          Add a pet first; the assistant answers about one pet at a time.
        </Typography>
      )}
      {pets.isSuccess && pets.data.length > 0 && (
        <ChatPanel
          messages={messages}
          busy={ask.isPending}
          error={error}
          onAsk={(q) => void onAsk(q)}
          onBook={onBook}
        />
      )}
    </section>
  )
}
