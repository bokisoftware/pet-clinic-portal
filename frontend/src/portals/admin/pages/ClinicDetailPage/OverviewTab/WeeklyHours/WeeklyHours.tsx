import './WeeklyHours.css';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { todayKey } from '../../../../../../lib/clinic';
import { OverviewPanel } from '../OverviewPanel';
import type { Props } from './WeeklyHours.types';
import { DAYS } from './WeeklyHours.constants';

export function WeeklyHours({ clinic }: Props) {
  const today = todayKey(clinic.timezone);
  return (
    <OverviewPanel title="Opening hours" testId="weekly-hours">
      <List disablePadding className="weekly-hours" data-testid="clinic-hours">
        {DAYS.map((day) => {
          const hours = clinic.openingHours[day.key];
          return (
            <ListItem
              key={day.key}
              disableGutters
              className={clsx('day', day.key === today && 'today', !hours && 'closed')}
              data-testid={`hours-${day.key}`}
            >
              <Typography variant="body2" className="day-name">
                {day.label}
              </Typography>
              <Typography variant="body2" className="day-hours">
                {hours ? `${hours.open}–${hours.close}` : 'Closed'}
              </Typography>
            </ListItem>
          );
        })}
      </List>
    </OverviewPanel>
  );
}
