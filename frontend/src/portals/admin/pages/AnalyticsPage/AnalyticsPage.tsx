import './AnalyticsPage.css'
import { useState, type FormEvent } from 'react'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import { ApiError } from '../../../../api/client'
import { useAdminClinics } from '../../../../api/hooks/useAdmin'
import { useAskAdmin } from '../../../../api/hooks/useAnalytics'
import type { AdminAnswer } from '../../../../api/types'
import { formatDate } from '../../../../api/format'
import { toShortId } from '../../../../lib/ids'

const SUGGESTIONS = [
  'How many appointments were completed this month?',
  'What is the no-show rate this year?',
  'How many patients does each clinic have?',
]

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/

export function toolLabel(name: string): string {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function describe(value: unknown, clinicName: (id: string) => string | undefined): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'row' : 'rows'}`
  if (typeof value !== 'object') return String(value)
  return Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => {
      const key = k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
      if (typeof v === 'string' && UUID.test(v)) return `${key}: ${clinicName(v) ?? toShortId(v)}`
      if (typeof v === 'string' && ISO_DATE.test(v)) return `${key}: ${formatDate(v)}`
      if (typeof v === 'number' && k === 'rate') return `${key}: ${Math.round(v * 1000) / 10}%`
      if (Array.isArray(v)) return `${key}: ${v.length}`
      if (typeof v === 'object') return `${key}: ${describe(v, clinicName)}`
      return `${key}: ${String(v)}`
    })
    .join(', ')
}

export function AnalyticsPage() {
  const clinics = useAdminClinics()
  const ask = useAskAdmin()
  const [question, setQuestion] = useState('')
  const [clinicId, setClinicId] = useState('')
  const [history, setHistory] = useState<{ question: string; answer: AdminAnswer }[]>([])
  const [error, setError] = useState<string | null>(null)
  const clinicName = (id: string) => clinics.data?.find((c) => c.id === id)?.name

  async function submit(e: FormEvent) {
    e.preventDefault()
    await askQuestion(question)
  }

  async function askQuestion(text: string) {
    const q = text.trim()
    if (!q || ask.isPending) return
    setError(null)
    try {
      const answer = await ask.mutateAsync(clinicId ? { question: q, clinicId } : { question: q })
      setHistory((h) => [{ question: q, answer }, ...h])
      setQuestion('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The question could not be answered. Try again.')
    }
  }

  return (
    <section className="analytics-page" data-testid="analytics-page">
      <Typography variant="h4" component="h2">
        Analytics
      </Typography>
      <form className="composer" onSubmit={(e) => void submit(e)}>
        <TextField
          select
          size="small"
          label="Clinic"
          value={clinicId}
          onChange={(e) => setClinicId(e.target.value)}
          slotProps={{
            select: { native: true },
            inputLabel: { shrink: true },
            htmlInput: { 'data-testid': 'analytics-clinic-select' },
          }}
        >
          <option value="">All clinics</option>
          {(clinics.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </TextField>
        <TextField
          className="question"
          size="small"
          label="Question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          fullWidth
          slotProps={{ htmlInput: { 'data-testid': 'analytics-question-input', maxLength: 1000 } }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={ask.isPending || !question.trim()}
          data-testid="analytics-ask-button"
        >
          {ask.isPending ? 'Working it out' : 'Ask'}
        </Button>
      </form>
      {error && (
        <Alert severity="error" onClose={() => setError(null)} data-testid="analytics-error">
          {error}
        </Alert>
      )}
      {history.length === 0 && !ask.isPending && (
        <div className="suggestions">
          {SUGGESTIONS.map((suggestion) => (
            <Chip
              key={suggestion}
              label={suggestion}
              variant="outlined"
              onClick={() => void askQuestion(suggestion)}
              data-testid="analytics-suggestion"
            />
          ))}
        </div>
      )}
      <div className="history">
        {history.map((h, i) => (
          <Card key={`${i}-${h.question}`} className="entry" data-testid="analytics-entry">
            <Typography className="q" variant="subtitle2" data-testid="analytics-question">
              {h.question}
            </Typography>
            <Typography variant="body1" data-testid="analytics-answer">
              {h.answer.answer}
            </Typography>
            {h.answer.toolCalls.length > 0 && (
              <div className="tools">
                <Typography className="label" variant="caption">
                  Looked up
                </Typography>
                <ul className="tool-list">
                  {h.answer.toolCalls.map((t, j) => (
                    <li key={j} className="tool" data-testid="analytics-tool-call">
                      <span className="name">{toolLabel(t.name)}</span>
                      <span className="args">{describe(t.arguments, clinicName)}</span>
                      <span className="result">{describe(t.result, clinicName)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        ))}
      </div>
    </section>
  )
}
