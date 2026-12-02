import './PetAppointments.css';
import Box from '@mui/material/Box';
import { AppointmentTable } from '../../../components/AppointmentTable';
import type { Appointment, Pet } from '../../../../../api/generated';

export type Props = { pet: Pet; appointments: Appointment[]; timeZone: string | undefined };

export function PetAppointments({ pet, appointments, timeZone }: Props) {
  const mine = appointments
    .filter((appointment) => appointment.petId === pet.id)
    .sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));

  return (
    <Box className="pet-appointments">
      <AppointmentTable
        appointments={mine}
        pets={[pet]}
        timeZone={timeZone}
        order="desc"
        showPet={false}
        searchable={false}
        emptyMessage="No appointments"
        testId="pet-appointments"
      />
    </Box>
  );
}
