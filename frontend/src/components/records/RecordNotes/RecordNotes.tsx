import './RecordNotes.css';
import Typography from '@mui/material/Typography';
import { recordDetails } from '../../../utils/records';
import type { PetRecord } from '../../../api/generated';

export type Props = { record: PetRecord; plain?: boolean };

export function RecordNotes({ record, plain = false }: Props) {
  return (
    <div className="record-notes">
      {(plain && record.kind === 'lab' ? [] : recordDetails(record)).map((line) => (
        <Typography key={line} variant="body2" className="detail">
          {line}
        </Typography>
      ))}
      {record.summary && (
        <Typography variant="body2" className="summary" data-testid="record-summary">
          {record.summary}
        </Typography>
      )}
    </div>
  );
}
