import './AppointmentTable.css';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatTime } from '../../../../lib/format';
import type { Appointment, Pet } from '../../../../api/generated/portal';
import { DataTable, type Column } from '../../../../components/DataTable/DataTable';
import { PetAvatar } from '../../../../components/PetAvatar';
import { StatusDot } from '../../../../components/StatusDot';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../lib/status';
import { canOwnerCancel } from '../../lib/appointments';
import { formatWeekdayDate } from '../../lib/dates';

type Props = {
  appointments: Appointment[];
  pets: Pet[];
  now: number;
  timeZone: string | undefined;
  order: 'asc' | 'desc';
  showPet: boolean;
  emptyMessage: string;
  testId: string;
  toolbar?: ReactNode;
  searchable?: boolean;
  onCancel: (appointment: Appointment) => void;
  onPrepare?: (appointment: Appointment) => void;
};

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
      sortValue: (a) => Date.parse(a.startsAt),
      render: (a) => (
        <Stack className="when">
          <Typography variant="body2" component="span" className="date">
            {formatWeekdayDate(a.startsAt, timeZone)}
          </Typography>
          <Typography variant="body2" component="span" className="muted">
            {formatTime(a.startsAt, timeZone)}
          </Typography>
        </Stack>
      ),
    },
    ...(showPet
      ? [{ key: 'pet', header: 'Pet', sortValue: (a: Appointment) => a.petName, render: petCell }]
      : []),
    { key: 'reason', header: 'Reason', render: (a) => a.reason },
    {
      key: 'vet',
      header: 'Vet',
      sortValue: (a) => a.vetDisplayName,
      render: (a) => a.vetDisplayName,
      hideOnNarrow: true,
    },
    { key: 'status', header: 'Status', sortValue: (a) => a.status, render: status },
    { key: 'actions', header: '', align: 'right', render: actions },
  ];

  return (
    <Box className="appointment-table">
      <DataTable
        rows={appointments}
        columns={columns}
        getRowId={(a) => a.id}
        searchText={searchable ? (a) => `${a.reason} ${a.petName} ${a.vetDisplayName}` : undefined}
        searchPlaceholder="Search appointments"
        toolbar={toolbar}
        defaultSort={{ key: 'when', direction: order }}
        emptyMessage={emptyMessage}
        testId={testId}
        rowTestId="appointment-item"
        phoneCard={(a) => (
          <Stack className="appointment-table-card">
            <Stack direction="row" className="card-top">
              <Typography variant="subtitle1" className="card-reason">
                {a.reason}
              </Typography>
              {status(a)}
            </Stack>
            <Typography variant="body2" className="muted">
              {formatWeekdayDate(a.startsAt, timeZone)} · {formatTime(a.startsAt, timeZone)}
            </Typography>
            <Stack direction="row" className="card-bottom">
              <Typography variant="body2" className="muted">
                {showPet && (
                  <Typography component="span" variant="body2" data-testid="appointment-pet">
                    {a.petName}
                  </Typography>
                )}
                {showPet && ' · '}
                {a.vetDisplayName}
              </Typography>
              {actions(a)}
            </Stack>
          </Stack>
        )}
      />
    </Box>
  );
}
