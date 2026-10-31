import './RecordList.css'
import { Fragment, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListSubheader from '@mui/material/ListSubheader'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import MonitorWeightIcon from '@mui/icons-material/MonitorWeightOutlined'
import VaccinesIcon from '@mui/icons-material/VaccinesOutlined'
import MedicationIcon from '@mui/icons-material/MedicationOutlined'
import StethoscopeIcon from '@mui/icons-material/MedicalServicesOutlined'
import NoteIcon from '@mui/icons-material/StickyNote2Outlined'
import clsx from 'clsx'
import { describeRecord, formatDate } from '../../../../api/format'
import type { RecordItem, RecordKind } from '../../../../api/types'
import { RECORD_KIND_LABEL } from '../../lib/patientRecords'

type Props = {
  records: RecordItem[]
  groupByYear?: boolean
  itemTestId?: string
  testId?: string
  className?: string
}

const KIND_ICON: Record<RecordKind, ReactNode> = {
  visit: <StethoscopeIcon fontSize="small" />,
  vaccination: <VaccinesIcon fontSize="small" />,
  weight: <MonitorWeightIcon fontSize="small" />,
  medication: <MedicationIcon fontSize="small" />,
  note: <NoteIcon fontSize="small" />,
}

function detailsOf(record: RecordItem): string[] {
  const data = record.data
  const lines: string[] = []
  if ('medications' in data) {
    for (const m of data.medications) {
      lines.push(`${m.name}: ${m.dosage}${m.durationDays ? `, ${m.durationDays} days` : ''}`)
    }
    if (data.followUpAt) lines.push(`Follow-up ${formatDate(data.followUpAt)}`)
  }
  return lines
}

function yearOf(record: RecordItem): string {
  return String(new Date(record.occurredAt).getFullYear())
}

export function RecordList({
  records,
  groupByYear = false,
  itemTestId = 'record-item',
  testId,
  className,
}: Props) {
  return (
    <List className={clsx('record-list', className)} disablePadding aria-label="Records" data-testid={testId}>
      {records.map((record, index) => {
        const year = yearOf(record)
        const previous = records[index - 1]
        const startsYear = groupByYear && (!previous || yearOf(previous) !== year)
        return (
          <Fragment key={record.id}>
            {startsYear && (
              <ListSubheader disableSticky disableGutters className="year">
                {year}
              </ListSubheader>
            )}
            <ListItem disableGutters className="item" data-testid={itemTestId} data-kind={record.kind}>
              <Box className={clsx('icon', record.kind)}>{KIND_ICON[record.kind]}</Box>
              <Stack className="body">
                <Stack direction="row" className="head">
                  <Typography variant="body1" className="text" data-testid="record-text">
                    {describeRecord(record)}
                  </Typography>
                  <Typography variant="body2" className="when">
                    {formatDate(record.occurredAt)}
                  </Typography>
                </Stack>
                <Typography variant="body2" className="kind">
                  {RECORD_KIND_LABEL[record.kind]}
                </Typography>
                {detailsOf(record).map((line) => (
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
          </Fragment>
        )
      })}
    </List>
  )
}
