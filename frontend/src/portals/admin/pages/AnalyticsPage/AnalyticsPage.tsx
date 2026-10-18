import './AnalyticsPage.css'
import { useState, type FormEvent } from 'react'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Card from '@mui/material/Card'
import { ApiError } from '../../../../api/client'
import { useAdminClinics } from '../../../../api/hooks/useAdmin'
import { useAskAdmin } from '../../../../api/hooks/useAnalytics'
import type { AdminAnswer } from '../../../../api/types'
import { toShortId } from '../../../../lib/ids'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `key: value` pairs for the trace; clinic ids become clinic names, other ids are shortened. */
export function describe(value: unknown, clinicName: (id: string) => string | undefined): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'row' : 'rows'}`
  if (typeof value !== 'object') return String(value)
  return Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => {
      const key = k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
      if (typeof v === 'string' && UUID.test(v)) return `${key}: ${clinicName(v) ?? toShortId(v)}`
      if (Array.isArray(v)) return `${key}: ${v.length}`
      if (typeof v === 'object') return `${key}: ${describe(v, clinicName)}`
      return `${key}: ${String(v)}`
    })
    .join(', ')
}

// Step 21: natural-language questions over clinic data; the API runs read-only tools and shows its trace.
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
    const q = question.trim()
    if (!q) return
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
          slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'analytics-clinic-select' } }}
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
          {ask.isPending ? 'Loading' : 'Ask'}
        </Button>
      </form>
      {error && (
        <Alert severity="error" onClose={() => setError(null)} data-testid="analytics-error">
          {error}
        </Alert>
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
                  Tools used
                </Typography>
                <ul className="tool-list">
                  {h.answer.toolCalls.map((t, j) => (
                    <li key={j} className="tool" data-testid="analytics-tool-call">
                      <span className="name">{t.name}</span>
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
