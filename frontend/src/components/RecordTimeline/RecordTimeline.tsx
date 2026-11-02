import './RecordTimeline.css';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import Card from '@mui/material/Card';
import { formatDateTime } from '../../api/format';
import { describeRecord, RECORD_KIND_LABEL } from '../../lib/records';
import type { RecordItem } from '../../api/types';
import { ErrorState } from '../ErrorState';
import { LoadingState } from '../LoadingState';

type Props = { records: RecordItem[] | undefined; isPending: boolean; isError: boolean; onRetry: () => void };

export function RecordTimeline({ records, isPending, isError, onRetry }: Props) {
  return (
    <section className="record-timeline" aria-label="Records" data-testid="record-timeline">
      {isPending && <LoadingState label="Loading records" />}
      {isError && <ErrorState message="Records could not be loaded." onRetry={onRetry} />}
      {records && records.length === 0 && (
        <Typography className="empty" variant="body2" data-testid="record-timeline-empty">
          No records
        </Typography>
      )}
      {records && records.length > 0 && (
        <ol className="items">
          {records.map((r) => (
            <li key={r.id}>
              <Card className="item" data-testid="record-item" data-kind={r.kind}>
                <div className="head">
                  <Chip
                    className="kind"
                    label={RECORD_KIND_LABEL[r.kind]}
                    size="small"
                    color={r.kind === 'visit' ? 'primary' : 'default'}
                  />
                  <Typography className="when" variant="caption">
                    {formatDateTime(r.occurredAt)}
                  </Typography>
                </div>
                <Typography className="text" variant="body2" data-testid="record-text">
                  {describeRecord(r)}
                </Typography>
                {r.summary && (
                  <Typography className="summary" variant="body2" data-testid="record-summary">
                    {r.summary}
                  </Typography>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
