import { AiBadge } from '../../../../components/ui/AiBadge';
import { useAiFeature } from '../../../../lib/useAiFeature';
import './PetRecordList.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatDate } from '../../../../lib/format';
import { RecordExplainPanel } from '../RecordExplainPanel';
import { RecordKindIcon } from '../../../../components/records/RecordKindIcon';
import { describeRecord, RECORD_KIND_LABEL } from '../../../../lib/records';
import { RecordNotes } from '../../../../components/records/RecordNotes';
import { EmptyState } from '../../../../components/ui/EmptyState';
import type { Props } from './PetRecordList.types';

import { DotList } from '../../../../components/ui/DotList/DotList';
export function PetRecordList({ records, emptyMessage }: Props) {
  const [explaining, setExplaining] = useState<string | null>(null);
  const explainOn = useAiFeature('record_explanations');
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
              <DotList items={[RECORD_KIND_LABEL[record.kind], formatDate(record.occurredAt)]} />
            </Typography>
            <RecordNotes record={record} />
            {explainOn && record.explainable && !record.summary && explaining !== record.id && (
              <span className="explain-row">
                <Button
                  size="small"
                  className="explain"
                  onClick={() => setExplaining(record.id)}
                  data-testid="explain-record-button"
                >
                  Explain
                </Button>
                <AiBadge feature="record_explanations" />
              </span>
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
