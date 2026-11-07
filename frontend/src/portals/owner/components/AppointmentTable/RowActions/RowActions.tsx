import './RowActions.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { canOwnerCancel } from '../../../lib/appointments';
import type { Props } from './RowActions.types';

export function RowActions({ appointment, now, onCancel, onPrepare }: Props) {
  const upcoming =
    (appointment.status === 'requested' || appointment.status === 'confirmed') &&
    Date.parse(appointment.startsAt) > now;
  const prepare = onPrepare && upcoming;
  const cancel = canOwnerCancel(appointment, now);
  if (!prepare && !cancel) return null;
  return (
    <Stack direction="row" className="row-actions">
      {prepare && (
        <Button
          size="small"
          className="prepare"
          onClick={() => onPrepare(appointment)}
          data-testid="prepare-button"
        >
          How to prepare
        </Button>
      )}
      {cancel && (
        <Button
          size="small"
          color="error"
          className="cancel"
          onClick={() => onCancel(appointment)}
          data-testid="cancel-appointment-button"
        >
          Cancel
        </Button>
      )}
    </Stack>
  );
}
