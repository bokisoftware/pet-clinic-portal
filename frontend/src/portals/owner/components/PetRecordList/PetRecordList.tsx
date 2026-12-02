import { useAiFeature } from '../../../../hooks/useAiFeature';
import './PetRecordList.css';
import { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { formatDate } from '../../../../utils/format';
import { RecordExplainPanel } from '../RecordExplainPanel';
import { RecordDeleteButton } from '../../../../components/records/RecordDeleteButton';
import { RecordKindIcon } from '../../../../components/records/RecordKindIcon';
import { describeRecord, ownerTitle } from '../../../../utils/records';
import { RecordNotes } from '../../../../components/records/RecordNotes';
import { EmptyState } from '../../../../components/ui/EmptyState';
import type { PetRecord } from '../../../../api/generated';

export type Props = { records: PetRecord[]; emptyMessage: string };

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
            <Stack direction="row" className="head">
              <Typography variant="body1" className="text" data-testid="record-text">
                {ownerTitle(record)}
              </Typography>
              <Typography variant="body2" className="when">
                {formatDate(record.occurredAt)}
              </Typography>
              {explainOn && record.explainable && !record.summary && explaining !== record.id && (
                <Tooltip title="Explain">
                  <IconButton
                    size="small"
                    className="explain"
                    aria-label={`Explain ${describeRecord(record)}`}
                    onClick={() => setExplaining(record.id)}
                    data-testid="explain-record-button"
                  >
                    <SparkIcon fontSize="inherit" />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
            {record.byOwner && (
              <Typography variant="caption" className="by" data-testid="record-by-owner">
                Added by you
              </Typography>
            )}
            <RecordNotes record={record} plain />
            {explaining === record.id && (
              <RecordExplainPanel record={record} onClose={() => setExplaining(null)} />
            )}
          </Stack>
          <RecordDeleteButton record={record} />
        </ListItem>
      ))}
    </List>
  );
}
