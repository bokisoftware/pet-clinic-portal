import './PetAppointments.css';
import { useNow } from '../../../../../lib/useNow';
import { useState } from 'react';
import Box from '@mui/material/Box';
import type { Appointment } from '../../../../../api/generated';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { AppointmentTable } from '../../../components/AppointmentTable';
import { useMutation } from '@tanstack/react-query';
import { cancelAppointmentMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './PetAppointments.types';

export function PetAppointments({ pet, appointments, timeZone }: Props) {
  const now = useNow();
  const cancel = useMutation(cancelAppointmentMutation());
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const mine = appointments
    .filter((appointment) => appointment.petId === pet.id)
    .sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));

  function closeCancel() {
    setCancelling(null);
    cancel.reset();
  }

  function onConfirmCancel() {
    if (cancelling) cancel.mutate({ path: { id: cancelling.id }, body: {} }, { onSuccess: closeCancel });
  }

  return (
    <Box className="pet-appointments">
      <AppointmentTable
        appointments={mine}
        pets={[pet]}
        now={now}
        timeZone={timeZone}
        order="desc"
        showPet={false}
        searchable={false}
        emptyMessage="No appointments"
        testId="pet-appointments"
        onCancel={setCancelling}
      />
      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this appointment?"
        confirmLabel="Cancel appointment"
        busy={cancel.isPending}
        error={cancel.error}
        onConfirm={onConfirmCancel}
        onClose={closeCancel}
      />
    </Box>
  );
}
