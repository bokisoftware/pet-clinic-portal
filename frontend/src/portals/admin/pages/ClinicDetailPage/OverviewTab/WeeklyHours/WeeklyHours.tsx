import './WeeklyHours.css'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import clsx from 'clsx'
import type { Clinic } from '../../../../../../api/types'
import { todayKey } from '../../../../../../lib/clinic'

const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const

type Props = { clinic: Clinic }

export function WeeklyHours({ clinic }: Props) {
  const today = todayKey(clinic.timezone)
  return (
    <Paper variant="outlined" component="section" className="weekly-hours">
      <Typography variant="h6" component="h2" className="heading">
        Opening hours
      </Typography>
      <List disablePadding data-testid="clinic-hours">
        {DAYS.map((day) => {
          const hours = clinic.openingHours[day.key]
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
          )
        })}
      </List>
    </Paper>
  )
}
