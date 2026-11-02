import './PetRecordList.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { formatDate } from '../../../../api/format';
import { EXPLAINABLE_KINDS } from '../../../../api/hooks/useRecords';
import type { RecordItem } from '../../../../api/types';
import { RecordExplainPanel } from '../../../../components/RecordExplainPanel';
import { RecordKindIcon } from '../../../../components/RecordKindIcon';
import { describeRecord, RECORD_KIND_LABEL, recordDetails } from '../../../../lib/records';
import { EmptyState } from '../../../../components/EmptyState';

type Props = { records: RecordItem[]; emptyMessage: string };

export function PetRecordList({ records, emptyMessage }: Props) {
  const [explaining, setExplaining] = useState<string | null>(null);
  if (records.length === 0) {
    return <EmptyState message={emptyMessage} testId="record-timeline-empty" />;
  }
  return (
    <List className="pet-record-list" disablePadding data-testid="record-timeline" aria-label="Records">
      {records.map((record) => (
        <ListItem key={record.id} className="item" data-testid="record-item" data-kind={record.kind}>
          <RecordKindIcon kind={record.kind} />
          <Stack className="body">
            <Typography variant="body1" className="text" data-testid="record-text">
              {describeRecord(record)}
            </Typography>
            <Typography variant="body2" className="kind">
              {RECORD_KIND_LABEL[record.kind]} · {formatDate(record.occurredAt)}
            </Typography>
            {recordDetails(record).map((line) => (
              <Typography key={line} variant="body2" className="detail">
                {line}
              </Typography>
            ))}
            {record.summary && (
              <Typography variant="body2" className="summary" data-testid="record-summary">
                {record.summary}
              </Typography>
            )}
            {EXPLAINABLE_KINDS.has(record.kind) && !record.summary && explaining !== record.id && (
              <Button
                size="small"
                className="explain"
                startIcon={<AutoAwesomeIcon />}
                onClick={() => setExplaining(record.id)}
                data-testid="explain-record-button"
              >
                Explain
              </Button>
            )}
            {explaining === record.id && (
              <RecordExplainPanel record={record} onClose={() => setExplaining(null)} />
            )}
          </Stack>
        </ListItem>
      ))}
    </List>
  );
}
