import './RecordTimeline.css'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import Card from '@mui/material/Card'
import { formatDate, formatDateTime } from '../../../../../api/format'
import type { RecordItem } from '../../../../../api/types'
import { ErrorState } from '../../../../../components/ErrorState'
import { LoadingState } from '../../../../../components/LoadingState'

type Props = { records: RecordItem[] | undefined; isPending: boolean; isError: boolean; onRetry: () => void }

/** One-line description of a record's data, per kind. */
export function describeRecord(r: RecordItem): string {
  const d = r.data
  if ('kg' in d) return `${d.kg} kg`
  if ('vaccine' in d) return d.nextDueAt ? `${d.vaccine}, next due ${formatDate(d.nextDueAt)}` : d.vaccine
  if ('diagnosis' in d) return d.diagnosis
  if ('dosage' in d) return `${d.name}: ${d.dosage}${d.durationDays ? ` for ${d.durationDays} days` : ''}`
  if ('text' in d) return d.text
  return ''
}

export function RecordTimeline({ records, isPending, isError, onRetry }: Props) {
  return (
    <section className="record-timeline" aria-label="Records" data-testid="record-timeline">
      {isPending && <LoadingState label="Loading records" />}
      {isError && <ErrorState message="Records could not be loaded." onRetry={onRetry} />}
      {records && records.length === 0 && (
        <Typography className="empty" variant="body2" data-testid="record-timeline-empty">
          No records yet.
        </Typography>
      )}
      {records && records.length > 0 && (
        <ol className="items">
          {records.map((r) => (
            <li key={r.id}>
              <Card className="item" data-testid="record-item" data-kind={r.kind}>
                <div className="head">
                  <Chip
                    className="kind"
                    label={r.kind}
                    size="small"
                    color={r.kind === 'visit' ? 'primary' : 'default'}
                  />
                  <Typography className="when" variant="caption">
                    {formatDateTime(r.occurredAt)}
                  </Typography>
                </div>
                <Typography className="text" variant="body2" data-testid="record-text">
                  {describeRecord(r)}
                </Typography>
                {r.summary && (
                  <Typography className="summary" variant="body2" data-testid="record-summary">
                    {r.summary}
                  </Typography>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
