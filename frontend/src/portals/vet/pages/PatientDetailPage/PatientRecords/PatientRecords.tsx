import './PatientRecords.css'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { useSearchParams } from 'react-router'
import type { RecordItem, RecordKind } from '../../../../../api/types'
import { EmptyState } from '../../../../../components/EmptyState'
import { isRecordKind, RECORD_KIND_FILTER_LABEL, VET_RECORD_KINDS } from '../../../lib/patientRecords'
import { RecordList } from '../../../components/RecordList'

type Props = { records: RecordItem[] }

const ALL = 'all'

export function PatientRecords({ records }: Props) {
  const [params, setParams] = useSearchParams()
  const requested = params.get('kind')
  const kind: RecordKind | null = isRecordKind(requested) ? requested : null
  const present = VET_RECORD_KINDS.filter((k) => records.some((record) => record.kind === k))
  const visible = kind ? records.filter((record) => record.kind === kind) : records

  function onKind(value: string | null) {
    if (value === null) return
    const next = new URLSearchParams(params)
    if (value === ALL) next.delete('kind')
    else next.set('kind', value)
    setParams(next, { replace: true })
  }

  return (
    <Stack className="patient-records">
      <Stack direction="row" className="toolbar">
        <ToggleButtonGroup
          exclusive
          size="small"
          value={kind ?? ALL}
          onChange={(_, value: string | null) => onKind(value)}
          aria-label="Record kind"
          className="kinds"
          data-testid="record-kind-filter"
        >
          <ToggleButton value={ALL} data-testid="record-kind-all">
            All
          </ToggleButton>
          {present.map((k) => (
            <ToggleButton key={k} value={k} data-testid={`record-kind-${k}`}>
              {RECORD_KIND_FILTER_LABEL[k]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
      <Paper variant="outlined" className="list" data-testid="record-timeline">
        {visible.length === 0 ? (
          <EmptyState message="No records" testId="record-timeline-empty" />
        ) : (
          <RecordList records={visible} groupByYear />
        )}
      </Paper>
    </Stack>
  )
}
