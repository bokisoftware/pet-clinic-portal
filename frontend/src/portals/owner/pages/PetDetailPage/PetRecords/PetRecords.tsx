import './PetRecords.css'
import { useState } from 'react'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import AddIcon from '@mui/icons-material/Add'
import { useSearchParams } from 'react-router'
import { useCreateRecord } from '../../../../../api/hooks/useRecords'
import type { RecordItem, RecordKind } from '../../../../../api/types'
import { RecordFormDialog } from '../../../../../components/RecordFormDialog'
import { RecordList } from '../../../components/RecordList'
import {
  isRecordKind,
  OWNER_RECORD_KINDS,
  RECORD_KIND_FILTER_LABEL,
  RECORD_KINDS,
} from '../../../lib/records'

type Props = { petId: string; records: RecordItem[] }

const ALL = 'all'

export function PetRecords({ petId, records }: Props) {
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const createRecord = useCreateRecord(petId)
  const requested = params.get('kind')
  const kind: RecordKind | null = isRecordKind(requested) ? requested : null
  const present = RECORD_KINDS.filter((k) => records.some((record) => record.kind === k))
  const visible = kind ? records.filter((record) => record.kind === kind) : records

  function onKind(value: string | null) {
    if (value === null) return
    const next = new URLSearchParams(params)
    if (value === ALL) next.delete('kind')
    else next.set('kind', value)
    setParams(next, { replace: true })
  }

  return (
    <Stack className="pet-records">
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
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={() => setAdding(true)}
          data-testid="add-record-button"
        >
          Add record
        </Button>
      </Stack>
      <Paper variant="outlined" className="list">
        <RecordList records={visible} emptyMessage="No records" />
      </Paper>
      <RecordFormDialog
        kinds={OWNER_RECORD_KINDS}
        open={adding}
        onClose={() => setAdding(false)}
        onSubmit={async (body) => {
          await createRecord.mutateAsync(body)
        }}
      />
    </Stack>
  )
}
