import './RowActions.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import CancelIcon from '@mui/icons-material/EventBusyOutlined';
import PrepareIcon from '@mui/icons-material/ChecklistOutlined';
import { useAiFeature } from '../../../../../lib/useAiFeature';
import { canOwnerCancel } from '../../../lib/appointments';
import type { Props } from './RowActions.types';

export function RowActions({ appointment, now, onCancel, onPrepare }: Props) {
  const upcoming =
    (appointment.status === 'requested' || appointment.status === 'confirmed') &&
    Date.parse(appointment.startsAt) > now;
  const prepOn = useAiFeature('visit_prep');
  const prepare = onPrepare && upcoming && prepOn;
  const cancel = canOwnerCancel(appointment, now);
  if (!prepare && !cancel) return null;
  return (
    <Stack direction="row" className="row-actions">
      {prepare && (
        <Tooltip title="How to prepare">
          <IconButton
            size="small"
            aria-label="How to prepare"
            onClick={() => onPrepare(appointment)}
            data-testid="prepare-button"
          >
            <PrepareIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      {cancel && (
        <Tooltip title="Cancel appointment">
          <IconButton
            size="small"
            color="error"
            aria-label="Cancel appointment"
            onClick={() => onCancel(appointment)}
            data-testid="cancel-appointment-button"
          >
            <CancelIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}
