import './PetAppointments.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import type { Appointment, Pet } from '../../../../../api/generated/portal';
import { ConfirmDialog } from '../../../../../components/ConfirmDialog';
import { AppointmentTable } from '../../../components/AppointmentTable';
import { useMutation } from '@tanstack/react-query';
import { cancelAppointmentMutation } from '../../../../../api/generated/portal/@tanstack/react-query.gen';

type Props = { pet: Pet; appointments: Appointment[]; timeZone: string | undefined };

export function PetAppointments({ pet, appointments, timeZone }: Props) {
  const cancel = useMutation(cancelAppointmentMutation());
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const mine = appointments
    .filter((appointment) => appointment.petId === pet.id)
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));

  async function onConfirmCancel() {
    if (!cancelling) return;
    await cancel.mutateAsync({ path: { id: cancelling.id }, body: {} });
    setCancelling(null);
  }

  return (
    <Box className="pet-appointments">
      <AppointmentTable
        appointments={mine}
        pets={[pet]}
        now={Date.now()}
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
        onConfirm={onConfirmCancel}
        onClose={() => setCancelling(null)}
      />
    </Box>
  );
}
