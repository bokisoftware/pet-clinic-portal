import './RecordList.css'
import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import MonitorWeightIcon from '@mui/icons-material/MonitorWeightOutlined'
import VaccinesIcon from '@mui/icons-material/VaccinesOutlined'
import MedicationIcon from '@mui/icons-material/MedicationOutlined'
import StethoscopeIcon from '@mui/icons-material/MedicalServicesOutlined'
import NoteIcon from '@mui/icons-material/StickyNote2Outlined'
import { describeRecord, formatDate } from '../../../../api/format'
import type { RecordItem, RecordKind } from '../../../../api/types'
import { EmptyState } from '../../../../components/EmptyState'
import { RECORD_KIND_LABEL } from '../../lib/records'

type Props = { records: RecordItem[]; emptyMessage: string }

const KIND_ICON: Record<RecordKind, ReactNode> = {
  visit: <StethoscopeIcon fontSize="small" />,
  vaccination: <VaccinesIcon fontSize="small" />,
  weight: <MonitorWeightIcon fontSize="small" />,
  medication: <MedicationIcon fontSize="small" />,
  note: <NoteIcon fontSize="small" />,
}

function medicationsOf(record: RecordItem): string[] {
  if (!('medications' in record.data)) return []
  return record.data.medications.map(
    (m) => `${m.name}: ${m.dosage}${m.durationDays ? `, ${m.durationDays} days` : ''}`,
  )
}

export function RecordList({ records, emptyMessage }: Props) {
  if (records.length === 0) {
    return <EmptyState message={emptyMessage} testId="record-timeline-empty" />
  }
  return (
    <List className="record-list" disablePadding data-testid="record-timeline" aria-label="Records">
      {records.map((record) => (
        <ListItem key={record.id} className="item" data-testid="record-item" data-kind={record.kind}>
          <Box className="icon">{KIND_ICON[record.kind]}</Box>
          <Stack className="body">
            <Stack direction="row" className="head">
              <Typography variant="body1" className="text" data-testid="record-text">
                {describeRecord(record)}
              </Typography>
              <Typography variant="body2" className="date">
                {formatDate(record.occurredAt)}
              </Typography>
            </Stack>
            <Typography variant="body2" className="kind">
              {RECORD_KIND_LABEL[record.kind]}
            </Typography>
            {medicationsOf(record).map((line) => (
              <Typography key={line} variant="body2" className="detail">
                {line}
              </Typography>
            ))}
            {record.summary && (
              <Typography variant="body2" className="summary" data-testid="record-summary">
                {record.summary}
              </Typography>
            )}
          </Stack>
        </ListItem>
      ))}
    </List>
  )
}
