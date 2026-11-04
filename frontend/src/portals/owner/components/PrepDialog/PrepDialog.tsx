import './PrepDialog.css';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { formatTime } from '../../../../lib/format';
import type { Appointment } from '../../../../api/generated/portal';
import { DemoWarning } from '../../../../components/DemoWarning';
import { formatWeekdayDate } from '../../lib/dates';
import { useQuery } from '@tanstack/react-query';
import { getAppointmentPrepOptions } from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../api/queryClient';

type Props = { appointment: Appointment | null; timeZone: string | undefined; onClose: () => void };

const PREP_STALE_MS = 24 * 60 * 60 * 1000;

export function PrepDialog({ appointment, timeZone, onClose }: Props) {
  const prep = useQuery({
    ...getAppointmentPrepOptions({ path: { id: appointment?.id ?? '' } }),
    enabled: appointment !== null,
    staleTime: PREP_STALE_MS,
    retry: 1,
    meta: MANUAL_REFRESH,
  });

  return (
    <Dialog
      className="prep-dialog"
      open={appointment !== null}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      data-testid="prep-dialog"
    >
      <DialogTitle>How to prepare</DialogTitle>
      <DialogContent className="content">
        {appointment && (
          <Typography variant="body2" className="when">
            {appointment.petName}: {appointment.reason}, {formatWeekdayDate(appointment.startsAt, timeZone)}{' '}
            at {formatTime(appointment.startsAt, timeZone)}
          </Typography>
        )}
        <DemoWarning what="prepared by AI" />
        {prep.isPending && (
          <div className="loading" aria-label="Preparing your checklist">
            <Skeleton variant="text" width="90%" />
            <Skeleton variant="text" width="75%" />
            <Skeleton variant="text" width="85%" />
          </div>
        )}
        {prep.isError && (
          <div className="retry" data-testid="prep-error">
            <Typography variant="body2">The checklist is unavailable right now.</Typography>
            <Button size="small" onClick={() => void prep.refetch()}>
              Retry
            </Button>
          </div>
        )}
        {prep.data && (
          <ul className="lines" data-testid="prep-lines">
            {prep.data.lines.map((line) => (
              <li key={line} data-testid="prep-line">
                <Typography variant="body1">{line}</Typography>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} data-testid="prep-close-button">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
