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

const EXAMPLES = [
  'How many appointments were completed this month?',
  'What is the no-show rate?',
  'Which vet has the most appointments?',
  'How many patients does each clinic have?',
]

// Step 21: natural-language questions over clinic data; the API runs read-only tools and shows its trace.
export function AnalyticsPage() {
  const clinics = useAdminClinics()
  const ask = useAskAdmin()
  const [question, setQuestion] = useState('')
  const [clinicId, setClinicId] = useState('')
  const [history, setHistory] = useState<{ question: string; answer: AdminAnswer }[]>([])
  const [error, setError] = useState<string | null>(null)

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
      <Typography className="hint" variant="body2">
        Ask in plain language. The assistant answers only with figures it looked up; the tools it used are
        listed under each answer.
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
          placeholder="Ask a question about appointments, patients or activity"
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
          {ask.isPending ? 'Asking…' : 'Ask'}
        </Button>
      </form>
      <div className="examples">
        {EXAMPLES.map((ex) => (
          <Chip
            key={ex}
            label={ex}
            size="small"
            variant="outlined"
            onClick={() => setQuestion(ex)}
            data-testid="analytics-example"
          />
        ))}
      </div>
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
                      <code className="name">{t.name}</code>
                      <code className="args">{JSON.stringify(t.arguments)}</code>
                      <span className="arrow">→</span>
                      <code className="result">{JSON.stringify(t.result)}</code>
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
