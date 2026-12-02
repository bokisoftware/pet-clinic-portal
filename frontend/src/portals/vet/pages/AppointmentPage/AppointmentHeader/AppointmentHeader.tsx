import Typography from '@mui/material/Typography';
import './AppointmentHeader.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { vetPath } from '../../../../../app/paths';
import { useAuth } from '../../../../../auth/useAuth';
import { PetAvatar } from '../../../../../components/pets/PetAvatar';
import { ObjectHeader } from '../../../../../components/ui/ObjectHeader/ObjectHeader';
import type { ObjectFact } from '../../../../../components/ui/ObjectHeader/ObjectHeader';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { formatDateTime, formatTime } from '../../../../../utils/format';
import { speciesLabel } from '../../../../../utils/pets';
import { appointmentStatusLabel, appointmentStatusTone, urgencyTone } from '../../../../../utils/status';
import type { ReactNode } from 'react';
import type { Appointment, Patient } from '../../../../../api/generated';

export type Props = {
  appointment: Appointment;
  patient: Patient | undefined;
  timeZone: string | undefined;
  actions: ReactNode;
  tabs: ReactNode;
};

export function AppointmentHeader({ appointment, patient, timeZone, actions, tabs }: Props) {
  const owner = patient?.owner;
  const { user } = useAuth();
  const facts: ObjectFact[] = [];
  const summary = (
    <>
      <Box component="span" className="part" data-testid="appointment-when">
        {formatDateTime(appointment.startsAt, timeZone)} – {formatTime(appointment.endsAt, timeZone)}
      </Box>
      <span className="sep"> · </span>
      <Box component="span" className="part" data-testid="appointment-reason">
        {appointment.reason}
      </Box>
      <span className="sep"> · </span>
      <Box component="span" className="part owner">
        {appointment.ownerDisplayName}
        {owner && (
          <>
            {' '}
            <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`} className="contact">
              {owner.phone}
            </Link>
          </>
        )}
      </Box>
      {appointment.vetUserId !== user?.id && (
        <>
          <span className="sep"> · </span>
          <span className="part">{appointment.vetDisplayName}</span>
        </>
      )}
    </>
  );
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
          <Typography variant="body2" component="span" className="species">
            {speciesLabel(appointment.petSpecies)}
          </Typography>
          <StatusDot
            label={appointmentStatusLabel(appointment.status)}
            tone={appointmentStatusTone(appointment.status)}
            testId="appointment-status"
          />
          {appointment.urgency && appointment.urgency !== 'routine' && (
            <StatusDot
              label={appointment.urgency}
              tone={urgencyTone(appointment.urgency)}
              testId="appointment-urgency"
            />
          )}
        </>
      }
      summary={summary}
      facts={facts}
      actions={actions}
      tabs={tabs}
    />
  );
}
