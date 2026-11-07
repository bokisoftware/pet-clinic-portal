import './PatientAppointments.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatDateTime } from '../../../../../lib/format';
import type { Appointment } from '../../../../../api/generated';
import { DataTable } from '../../../../../components/ui/DataTable/DataTable';
import type { Column } from '../../../../../components/ui/DataTable/DataTable.types';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../../lib/status';
import type { Props } from './PatientAppointments.types';
import { vetPath } from '../../../../../app/paths';

export function PatientAppointments({ appointments, timeZone }: Props) {
  function statusOf(appointment: Appointment) {
    return (
      <StatusDot
        tone={appointmentStatusTone(appointment.status)}
        label={appointmentStatusLabel(appointment.status)}
      />
    );
  }

  const columns: Column<Appointment>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (appointment) => formatDateTime(appointment.startsAt, timeZone),
      sortValue: (appointment) => Date.parse(appointment.startsAt),
    },
    {
      key: 'vet',
      header: 'Vet',
      render: (appointment) => appointment.vetDisplayName,
      sortValue: (appointment) => appointment.vetDisplayName,
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (appointment) => (
        <Typography variant="body2" className="reason">
          {appointment.reason}
        </Typography>
      ),
    },
    { key: 'status', header: 'Status', render: statusOf, sortValue: (appointment) => appointment.status },
  ];

  return (
    <Box className="patient-appointments">
      <DataTable
        rows={appointments}
        columns={columns}
        getRowId={(appointment) => appointment.id}
        rowHref={(appointment) => vetPath.appointment(appointment.id)}
        searchText={(appointment) =>
          `${appointment.reason} ${appointment.vetDisplayName} ${appointment.status}`
        }
        searchPlaceholder="Search appointments"
        defaultSort={{ key: 'date', direction: 'desc' }}
        emptyMessage="No appointments"
        testId="patient-appointments"
        rowTestId="patient-appointment-row"
        phoneCard={(appointment) => (
          <Stack className="phone-card">
            <Stack direction="row" className="card-head">
              <Typography variant="body1" className="card-title">
                {formatDateTime(appointment.startsAt, timeZone)}
              </Typography>
              {statusOf(appointment)}
            </Stack>
            <Typography variant="body2" className="card-muted">
              {appointment.reason} · {appointment.vetDisplayName}
            </Typography>
          </Stack>
        )}
      />
    </Box>
  );
}
