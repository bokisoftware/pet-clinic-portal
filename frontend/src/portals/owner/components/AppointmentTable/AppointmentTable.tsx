import './AppointmentTable.css';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatTime } from '../../../../lib/format';
import type { Appointment } from '../../../../api/generated';
import { DataTable } from '../../../../components/ui/DataTable/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable.types';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../lib/status';
import { canOwnerCancel } from '../../lib/appointments';
import { formatWeekdayDate } from '../../lib/dates';
import type { Props } from './AppointmentTable.types';

export function AppointmentTable({
  appointments,
  pets,
  now,
  timeZone,
  order,
  showPet,
  emptyMessage,
  testId,
  toolbar,
  searchable = true,
  onCancel,
  onPrepare,
}: Props) {
  const petsById = new Map(pets.map((pet) => [pet.id, pet]));

  function status(appointment: Appointment) {
    return (
      <StatusDot
        label={appointmentStatusLabel(appointment.status)}
        tone={appointmentStatusTone(appointment.status)}
        testId="appointment-status"
      />
    );
  }

  function actions(appointment: Appointment) {
    const upcoming =
      (appointment.status === 'requested' || appointment.status === 'confirmed') &&
      Date.parse(appointment.startsAt) > now;
    const prepare = onPrepare && upcoming;
    const cancel = canOwnerCancel(appointment, now);
    if (!prepare && !cancel) return null;
    return (
      <Stack direction="row" className="actions">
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

  function petCell(appointment: Appointment) {
    const pet = petsById.get(appointment.petId);
    return (
      <Stack direction="row" className="pet">
        {pet && <PetAvatar pet={pet} size="sm" className="pet-avatar-xs" />}
        <Typography variant="body2" component="span" data-testid="appointment-pet">
          {appointment.petName}
        </Typography>
      </Stack>
    );
  }

  const columns: Column<Appointment>[] = [
    {
      key: 'when',
      header: 'When',
      sortValue: (appointment) => Date.parse(appointment.startsAt),
      render: (appointment) => (
        <Stack className="when">
          <Typography variant="body2" component="span" className="date">
            {formatWeekdayDate(appointment.startsAt, timeZone)}
          </Typography>
          <Typography variant="body2" component="span" className="muted">
            {formatTime(appointment.startsAt, timeZone)}
          </Typography>
        </Stack>
      ),
    },
    ...(showPet
      ? [
          {
            key: 'pet',
            header: 'Pet',
            sortValue: (appointment: Appointment) => appointment.petName,
            render: petCell,
          },
        ]
      : []),
    { key: 'reason', header: 'Reason', render: (appointment) => appointment.reason },
    {
      key: 'vet',
      header: 'Vet',
      sortValue: (appointment) => appointment.vetDisplayName,
      render: (appointment) => appointment.vetDisplayName,
      hideOnNarrow: true,
    },
    { key: 'status', header: 'Status', sortValue: (appointment) => appointment.status, render: status },
    { key: 'actions', header: '', align: 'right', render: actions },
  ];

  return (
    <Box className="appointment-table">
      <DataTable
        rows={appointments}
        columns={columns}
        getRowId={(appointment) => appointment.id}
        searchText={
          searchable
            ? (appointment) => `${appointment.reason} ${appointment.petName} ${appointment.vetDisplayName}`
            : undefined
        }
        searchPlaceholder="Search appointments"
        toolbar={toolbar}
        defaultSort={{ key: 'when', direction: order }}
        emptyMessage={emptyMessage}
        testId={testId}
        rowTestId="appointment-item"
        phoneCard={(appointment) => (
          <Stack className="appointment-table-card">
            <Stack direction="row" className="card-top">
              <Typography variant="subtitle1" className="card-reason">
                {appointment.reason}
              </Typography>
              {status(appointment)}
            </Stack>
            <Typography variant="body2" className="muted">
              {formatWeekdayDate(appointment.startsAt, timeZone)} ·{' '}
              {formatTime(appointment.startsAt, timeZone)}
            </Typography>
            <Stack direction="row" className="card-bottom">
              <Typography variant="body2" className="muted">
                {showPet && (
                  <Typography component="span" variant="body2" data-testid="appointment-pet">
                    {appointment.petName}
                  </Typography>
                )}
                {showPet && ' · '}
                {appointment.vetDisplayName}
              </Typography>
              {actions(appointment)}
            </Stack>
          </Stack>
        )}
      />
    </Box>
  );
}
