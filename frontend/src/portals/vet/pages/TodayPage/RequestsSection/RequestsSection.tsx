import './RequestsSection.css';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import Typography from '@mui/material/Typography';
import { useAuth } from '../../../../../auth/useAuth';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { TodayAppointmentRow } from '../TodayAppointmentRow';
import { REQUESTS_SHOWN } from '../TodayPage';
import type { Appointment } from '../../../../../api/generated';

export type Props = {
  pending: Appointment[] | undefined;
  timeZone: string | undefined;
  confirming: boolean;
  onConfirm: (id: string) => void;
};

export function RequestsSection({ pending, timeZone, confirming, onConfirm }: Props) {
  const { user } = useAuth();
  return (
    <SettingsSection id="to-confirm" title="Requests" className="requests-section">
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
                appointment.vetUserId === user?.id ? null : (
                  <Typography variant="caption" className="vet">
                    {appointment.vetDisplayName}
                  </Typography>
                )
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
