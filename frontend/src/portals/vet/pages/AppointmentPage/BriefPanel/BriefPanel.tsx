import './BriefPanel.css'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import TrendingDownIcon from '@mui/icons-material/TrendingDown'
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat'
import clsx from 'clsx'
import { describeRecord, formatDate, formatDateTime } from '../../../../../api/format'
import { useAppointmentBrief, useAppointmentSynopsis } from '../../../../../api/hooks/useBrief'
import { ErrorState } from '../../../../../components/ErrorState'
import { LoadingState } from '../../../../../components/LoadingState'
import { HistorySummary } from '../../../../../components/HistorySummary'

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
          <HistorySummary
            className="synopsis"
            lines={synopsis.data?.lines}
            isPending={synopsis.isPending}
            isError={synopsis.isError}
            onRetry={() => void synopsis.refetch()}
          />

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
