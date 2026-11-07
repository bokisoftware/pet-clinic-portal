import './RecordNotes.css';
import Typography from '@mui/material/Typography';
import { recordDetails } from '../../../lib/records';
import type { Props } from './RecordNotes.types';

export function RecordNotes({ record }: Props) {
  return (
    <div className="record-notes">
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
    </div>
  );
}
