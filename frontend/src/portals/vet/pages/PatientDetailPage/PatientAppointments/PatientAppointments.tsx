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
      render: (a) => formatDateTime(a.startsAt, timeZone),
      sortValue: (a) => Date.parse(a.startsAt),
    },
    { key: 'vet', header: 'Vet', render: (a) => a.vetDisplayName, sortValue: (a) => a.vetDisplayName },
    {
      key: 'reason',
      header: 'Reason',
      render: (a) => (
        <Typography variant="body2" className="reason">
          {a.reason}
        </Typography>
      ),
    },
    { key: 'status', header: 'Status', render: statusOf, sortValue: (a) => a.status },
  ];

  return (
    <Box className="patient-appointments">
      <DataTable
        rows={appointments}
        columns={columns}
        getRowId={(a) => a.id}
        rowHref={(a) => vetPath.appointment(a.id)}
        searchText={(a) => `${a.reason} ${a.vetDisplayName} ${a.status}`}
        searchPlaceholder="Search appointments"
        defaultSort={{ key: 'date', direction: 'desc' }}
        emptyMessage="No appointments"
        testId="patient-appointments"
        rowTestId="patient-appointment-row"
        phoneCard={(a) => (
          <Stack className="phone-card">
            <Stack direction="row" className="card-head">
              <Typography variant="body1" className="card-title">
                {formatDateTime(a.startsAt, timeZone)}
              </Typography>
              {statusOf(a)}
            </Stack>
            <Typography variant="body2" className="card-muted">
              {a.reason} · {a.vetDisplayName}
            </Typography>
          </Stack>
        )}
      />
    </Box>
  );
}
