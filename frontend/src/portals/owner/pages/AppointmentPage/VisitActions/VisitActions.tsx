import './VisitActions.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import {
  cancelAppointmentMutation,
  getClinicOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../../app/paths';
import { AddToCalendarButton } from '../../../../../components/appointments/AddToCalendarButton';
import { RescheduleDialog } from '../../../../../components/appointments/RescheduleDialog';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { useAiFeature } from '../../../../../hooks/useAiFeature';
import { useNow } from '../../../../../hooks/useNow';
import { PrepDialog } from '../../../components/PrepDialog';
import { canOwnerCancel, isUpcoming } from '../../../lib/appointments';

import type { VisitProps } from '../AppointmentPage';

export type Open = 'move' | 'prepare' | 'cancel' | null;

export function VisitActions({ appointment }: VisitProps) {
  const { clinicSlug = '' } = useParams();
  const navigate = useNavigate();
  const now = useNow();
  const [open, setOpen] = useState<Open>(null);
  const clinic = useQuery({
    ...getClinicOptions({ path: { slug: clinicSlug } }),
    enabled: clinicSlug !== '',
  });
  const cancel = useMutation(cancelAppointmentMutation());
  const prepOn = useAiFeature('visit_prep');
  const upcoming = isUpcoming(appointment, now);
  const changeable = canOwnerCancel(appointment, now);
  if (!upcoming) return null;
  const close = () => {
    setOpen(null);
    cancel.reset();
  };
  return (
    <Stack direction="row" className="visit-actions">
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
      {prepOn && (
        <Button onClick={() => setOpen('prepare')} data-testid="visit-prepare">
          How to prepare
        </Button>
      )}
      {changeable && (
        <>
          <Button variant="outlined" onClick={() => setOpen('move')} data-testid="visit-move">
            Move
          </Button>
          <Button color="error" onClick={() => setOpen('cancel')} data-testid="visit-cancel">
            Cancel
          </Button>
        </>
      )}
      <RescheduleDialog
        open={open === 'move'}
        appointment={appointment}
        clinicSlug={clinicSlug}
        timeZone={clinic.data?.timezone}
        onClose={close}
      />
      <PrepDialog appointment={open === 'prepare' ? appointment : null} onClose={close} />
      <ConfirmDialog
        open={open === 'cancel'}
        title="Cancel this appointment?"
        confirmLabel="Cancel appointment"
        busy={cancel.isPending}
        error={cancel.error}
        onConfirm={() =>
          cancel.mutate(
            { path: { id: appointment.id }, body: {} },
            { onSuccess: () => void navigate(ownerPath.appointments(clinicSlug)) },
          )
        }
        onClose={close}
      />
    </Stack>
  );
}
