import './AppointmentHeader.css';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import { vetPath } from '../../../../../app/paths';
import { PetAvatar } from '../../../../../components/pets/PetAvatar';
import { ObjectHeader } from '../../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { formatDateTime, formatTime } from '../../../../../lib/format';
import { speciesLabel } from '../../../../../lib/pets';
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from '../../../../../lib/status';
import type { Props } from './AppointmentHeader.types';

export function AppointmentHeader({ appointment, patient, timeZone, actions, tabs }: Props) {
  const owner = patient?.owner;
  const facts: ObjectFact[] = [
    {
      label: 'When',
      testId: 'appointment-when',
      value: `${formatDateTime(appointment.startsAt, timeZone)} – ${formatTime(appointment.endsAt, timeZone)}`,
    },
    { label: 'Vet', value: appointment.vetDisplayName },
    {
      label: 'Owner',
      value: (
        <Box component="span" className="owner">
          <Box component="span">{appointment.ownerDisplayName}</Box>
          {owner && (
            <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`} className="contact">
              {owner.phone}
            </Link>
          )}
        </Box>
      ),
    },
    {
      label: 'Reason',
      value: (
        <Box component="span" data-testid="appointment-reason">
          {appointment.reason}
        </Box>
      ),
    },
  ];
  if (appointment.cancelReason)
    facts.push({
      label: 'Cancellation reason',
      value: (
        <Box component="span" data-testid="appointment-cancel-reason">
          {appointment.cancelReason}
        </Box>
      ),
    });

  return (
    <ObjectHeader
      testId="appointment-header"
      back={{ to: vetPath.schedule(), label: 'Schedule', testId: 'back-to-schedule-link' }}
      avatar={
        <PetAvatar
          className="avatar"
          pet={
            patient?.pet ?? {
              id: appointment.petId,
              name: appointment.petName,
              species: 'other',
              photoUpdatedAt: null,
            }
          }
        />
      }
      title={
        <Box component="span" data-testid="appointment-pet-name">
          {appointment.petName}
        </Box>
      }
      badges={
        <>
          <Chip label={speciesLabel(appointment.petSpecies)} size="small" variant="outlined" />
          <StatusDot
            label={appointmentStatusLabel(appointment.status)}
            tone={appointmentStatusTone(appointment.status)}
            testId="appointment-status"
          />
          {appointment.urgency && (
            <StatusDot
              label={appointment.urgency}
              tone={urgencyTone(appointment.urgency)}
              testId="appointment-urgency"
            />
          )}
        </>
      }
      facts={facts}
      actions={actions}
      tabs={tabs}
    />
  );
}
