import './BriefPanel.css'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import TrendingDownIcon from '@mui/icons-material/TrendingDown'
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import Skeleton from '@mui/material/Skeleton'
import Button from '@mui/material/Button'
import clsx from 'clsx'
import { describeRecord, formatDate, formatDateTime } from '../../../../../api/format'
import { useAppointmentBrief, useAppointmentSynopsis } from '../../../../../api/hooks/useBrief'
import { ErrorState } from '../../../../../components/ErrorState'
import { LoadingState } from '../../../../../components/LoadingState'

type Props = { appointmentId: string }

export function BriefPanel({ appointmentId }: Props) {
  const brief = useAppointmentBrief(appointmentId)
  const synopsis = useAppointmentSynopsis(appointmentId)

  return (
    <Card className="brief-panel" data-testid="brief-panel">
      <Typography variant="h6" component="h3">
        Pre-visit brief
      </Typography>
      {brief.isPending && <LoadingState label="Preparing brief" />}
      {brief.isError && (
        <ErrorState message="The brief could not be loaded." onRetry={() => void brief.refetch()} />
      )}
      {brief.isSuccess && (
        <div className="body">
          <div className="block synopsis" data-testid="brief-synopsis">
            <Typography className="label" variant="caption">
              <AutoAwesomeIcon className="ai-mark" fontSize="inherit" />
              History
            </Typography>
            {synopsis.isPending && (
              <div className="synopsis-loading" aria-label="Summarising history">
                <Skeleton variant="text" width="90%" />
                <Skeleton variant="text" width="70%" />
                <Skeleton variant="text" width="80%" />
              </div>
            )}
            {synopsis.isError && (
              <div className="synopsis-error">
                <Typography className="muted" variant="body2">
                  The summary is unavailable.
                </Typography>
                <Button size="small" onClick={() => void synopsis.refetch()}>
                  Retry
                </Button>
              </div>
            )}
            {synopsis.isSuccess && (
              <ul className="synopsis-lines">
                {synopsis.data.lines.map((line) => (
                  <li key={line} data-testid="brief-synopsis-line">
                    <Typography variant="body2">{line}</Typography>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="block">
            <Typography className="label" variant="caption">
              Owner's reason
            </Typography>
            <Typography variant="body1" data-testid="brief-reason">
              {brief.data.reason}
            </Typography>
            {brief.data.triageNote && (
              <Typography className="triage" variant="body2" data-testid="brief-triage">
                Triage{brief.data.urgency ? ` (${brief.data.urgency})` : ''}: {brief.data.triageNote}
              </Typography>
            )}
          </div>

          <div className="block">
            <Typography className="label" variant="caption">
              Weight
            </Typography>
            {brief.data.lastWeight ? (
              <div className={clsx('weight', brief.data.lastWeight.trend)} data-testid="brief-weight">
                <Typography variant="body1">{brief.data.lastWeight.kg} kg</Typography>
                {brief.data.lastWeight.trend === 'up' && <TrendingUpIcon fontSize="small" />}
                {brief.data.lastWeight.trend === 'down' && <TrendingDownIcon fontSize="small" />}
                {brief.data.lastWeight.trend === 'stable' && <TrendingFlatIcon fontSize="small" />}
                {brief.data.lastWeight.deltaKg !== null && (
                  <Typography variant="caption" data-testid="brief-weight-delta">
                    {brief.data.lastWeight.deltaKg > 0 ? '+' : ''}
                    {brief.data.lastWeight.deltaKg} kg since the previous weighing
                  </Typography>
                )}
                <Typography className="muted" variant="caption">
                  {formatDate(brief.data.lastWeight.occurredAt)}
                </Typography>
              </div>
            ) : (
              <Typography className="muted" variant="body2">
                None
              </Typography>
            )}
          </div>

          <div className="block">
            <Typography className="label" variant="caption">
              Vaccinations due
            </Typography>
            {brief.data.dueVaccinations.length === 0 ? (
              <Typography className="muted" variant="body2" data-testid="brief-no-vaccinations">
                None
              </Typography>
            ) : (
              <div className="chips">
                {brief.data.dueVaccinations.map((v) => (
                  <Chip
                    key={v.recordId}
                    size="small"
                    color={v.overdue ? 'error' : 'warning'}
                    label={`${v.vaccine} · ${v.overdue ? 'overdue' : 'due'} ${formatDate(v.nextDueAt)}`}
                    data-testid="brief-vaccination"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="block">
            <Typography className="label" variant="caption">
              Last records
            </Typography>
            <ul className="records" data-testid="brief-records">
              {brief.data.lastRecords.map((r) => (
                <li key={r.id} className="record" data-testid="brief-record">
                  <Chip className="kind" label={r.kind} size="small" />
                  <Typography variant="body2">{describeRecord(r)}</Typography>
                  <Typography className="muted" variant="caption">
                    {formatDateTime(r.occurredAt)}
                  </Typography>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Card>
  )
}
