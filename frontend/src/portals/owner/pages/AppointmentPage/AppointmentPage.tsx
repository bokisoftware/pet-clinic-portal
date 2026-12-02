import './AppointmentPage.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router';
import { getAppointmentOptions } from '../../../../api/generated/@tanstack/react-query.gen';
import { ownerPath } from '../../../../app/paths';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { QueryView } from '../../../../components/ui/QueryView';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { formatTime } from '../../../../utils/format';
import { toUuid } from '../../../../utils/ids';
import { appointmentStatusLabel, appointmentStatusTone } from '../../../../utils/status';
import { useClinicTimeZone } from '../../../../hooks/useClinicTimeZone';
import { formatWeekdayDate } from '../../lib/dates';
import { VisitActions } from './VisitActions';
import { VisitOutcome } from './VisitOutcome';
import type { Appointment } from '../../../../api/generated';

export type VisitProps = { appointment: Appointment };

export function AppointmentPage() {
  const { clinicSlug = '', appointmentId: param = '' } = useParams();
  const appointment = useQuery(getAppointmentOptions({ path: { id: toUuid(param) } }));
  const timeZone = useClinicTimeZone();
  return (
    <Box component="section" className="owner-appointment-page" data-testid="owner-appointment-page">
      <QueryView
        query={appointment}
        loading="Loading appointment"
        error="The appointment could not be loaded."
      >
        {(visit) => (
          <>
            <PageHeader
              title={visit.reason}
              back={{ to: ownerPath.appointments(clinicSlug), label: 'Appointments' }}
              actions={<VisitActions appointment={visit} />}
            />
            <dl className="facts">
              <dt>When</dt>
              <dd data-testid="visit-when">
                {formatWeekdayDate(visit.startsAt, timeZone)}, {formatTime(visit.startsAt, timeZone)}
              </dd>
              <dt>Pet</dt>
              <dd>
                <Link component={RouterLink} to={ownerPath.pet(clinicSlug, visit.petId)}>
                  {visit.petName}
                </Link>
              </dd>
              <dt>Vet</dt>
              <dd>{visit.vetDisplayName}</dd>
              <dt>Status</dt>
              <dd>
                <StatusDot
                  label={appointmentStatusLabel(visit.status)}
                  tone={appointmentStatusTone(visit.status)}
                  testId="visit-status"
                />
              </dd>
            </dl>
            {visit.status === 'completed' && <VisitOutcome appointment={visit} />}
          </>
        )}
      </QueryView>
    </Box>
  );
}
