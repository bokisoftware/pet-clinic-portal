import './RequestsSection.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { vetPath } from '../../../../../app/paths';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { TodayAppointmentRow } from '../TodayAppointmentRow';
import { REQUESTS_SHOWN } from '../TodayPage.helpers';
import type { Props } from './RequestsSection.types';

export function RequestsSection({ pending, timeZone, confirming, onConfirm }: Props) {
  return (
    <SettingsSection
      id="to-confirm"
      title="Waiting for confirmation"
      className="requests-section"
      actions={
        pending && pending.length > REQUESTS_SHOWN ? (
          <Link
            component={RouterLink}
            to={vetPath.schedule()}
            variant="body2"
            data-testid="all-requests-link"
          >
            All {pending.length} in the calendar
          </Link>
        ) : undefined
      }
    >
      {pending?.length === 0 && <EmptyState message="No requests" />}
      {pending && pending.length > 0 && (
        <List disablePadding className="list" data-testid="requests-list">
          {pending.slice(0, REQUESTS_SHOWN).map((appointment) => (
            <TodayAppointmentRow
              key={appointment.id}
              appointment={appointment}
              timeZone={timeZone}
              withDate
              aside={
                <Typography variant="caption" className="vet">
                  {appointment.vetDisplayName}
                </Typography>
              }
              action={
                <Button
                  size="small"
                  variant="outlined"
                  disabled={confirming}
                  onClick={() => onConfirm(appointment.id)}
                  data-testid="quick-confirm-button"
                >
                  Confirm
                </Button>
              }
            />
          ))}
        </List>
      )}
    </SettingsSection>
  );
}
