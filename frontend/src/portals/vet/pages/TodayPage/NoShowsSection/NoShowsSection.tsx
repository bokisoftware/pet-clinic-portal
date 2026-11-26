import './NoShowsSection.css';
import List from '@mui/material/List';
import { AiBadge } from '../../../../../components/ui/AiBadge';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { TodayAppointmentRow } from '../TodayAppointmentRow';
import type { Props } from './NoShowsSection.types';

export function NoShowsSection({ risky, timeZone }: Props) {
  return (
    <SettingsSection
      id="no-shows"
      title="Likely no-shows"
      className="no-shows-section"
      actions={<AiBadge feature="no_show_risk" />}
    >
      {risky.length === 0 ? (
        <EmptyState message="None this week" />
      ) : (
        <List disablePadding className="list" data-testid="risk-list">
          {risky.map(({ appointment, risk }) => (
            <TodayAppointmentRow
              key={appointment.id}
              appointment={appointment}
              timeZone={timeZone}
              withDate
              aside={
                <StatusDot
                  label={`${Math.round(risk.probability * 100)}%`}
                  tone={risk.level === 'high' ? 'error' : 'warning'}
                />
              }
            />
          ))}
        </List>
      )}
    </SettingsSection>
  );
}
