import './AppointmentsPage.css'
import Typography from '@mui/material/Typography'

// Owner appointments list; step 12 fills it in.
export function AppointmentsPage() {
  return (
    <section className="appointments-page" data-testid="appointments-page">
      <Typography variant="h4" component="h2">
        Appointments
      </Typography>
    </section>
  )
}
