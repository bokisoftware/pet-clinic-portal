import { useState } from 'react';
import { RescheduleDialog } from '../../../../../components/appointments/RescheduleDialog';
import './RowActions.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import MoveIcon from '@mui/icons-material/EditCalendarOutlined';
import CancelIcon from '@mui/icons-material/EventBusyOutlined';
import PrepareIcon from '@mui/icons-material/ChecklistOutlined';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { getClinicOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { AddToCalendarButton } from '../../../../../components/appointments/AddToCalendarButton';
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
  const [moving, setMoving] = useState(false);
  const { clinicSlug = '' } = useParams();
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  if (!upcoming && !cancel) return null;
  return (
    <Stack direction="row" className="row-actions">
      {upcoming && (
        <AddToCalendarButton
          visit={{
            id: appointment.id,
            petName: appointment.petName,
            reason: appointment.reason,
            vetName: appointment.vetDisplayName,
            startsAt: appointment.startsAt,
            endsAt: appointment.endsAt,
            confirmed: appointment.status === 'confirmed',
            clinicName: clinic.data?.name,
            address: clinic.data?.address,
          }}
        />
      )}
      {cancel && (
        <>
          <Tooltip title="Move">
            <IconButton
              size="small"
              aria-label="Move appointment"
              onClick={() => setMoving(true)}
              data-testid="reschedule-button"
            >
              <MoveIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <RescheduleDialog
            open={moving}
            appointment={appointment}
            clinicSlug={clinicSlug}
            timeZone={clinic.data?.timezone}
            onClose={() => setMoving(false)}
          />
        </>
      )}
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
