import './LandingPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Link from '@mui/material/Link'
import { Link as RouterLink } from 'react-router'
import { useClinics } from '../../api/hooks/useClinics'
import { useHealth } from '../../api/hooks/useHealth'
import { LoadingState } from '../../components/LoadingState'
import { ErrorState } from '../../components/ErrorState'

// Lists active clinics → /c/:slug/login, plus the admin login link (section 3).
export function LandingPage() {
  const health = useHealth()
  const clinics = useClinics()

  return (
    <Container className="landing-page" maxWidth="md" data-testid="landing-page">
      <Typography className="title" variant="h3" component="h1">
        Pet Portal
      </Typography>
      <Typography className="subtitle" variant="body1">
        One portal for owners, vets and clinic admins. Pick your clinic to continue.
      </Typography>

      <section className="clinics" aria-label="Clinics">
        {clinics.isPending && <LoadingState label="Loading clinics" />}
        {clinics.isError && (
          <ErrorState message="Clinics could not be loaded." onRetry={() => void clinics.refetch()} />
        )}
        {clinics.isSuccess && (
          <div className="clinic-grid">
            {clinics.data.map((clinic) => (
              <Card key={clinic.id} className="clinic-card" data-testid="clinic-item">
                <CardActionArea
                  className="clinic-action"
                  component={RouterLink}
                  to={`/c/${clinic.slug}/login`}
                  data-testid={`clinic-link-${clinic.slug}`}
                >
                  <Typography className="clinic-name" variant="h6" component="h2">
                    {clinic.name}
                  </Typography>
                  <Typography className="clinic-address" variant="body2">
                    {clinic.address}
                  </Typography>
                </CardActionArea>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Typography className="admin" variant="body2">
        Clinic administrator?{' '}
        <Link component={RouterLink} to="/admin/login" data-testid="admin-login-link">
          Admin log in
        </Link>
      </Typography>

      <section className="health" aria-label="API status">
        {health.isPending && <LoadingState label="Checking API" />}
        {health.isError && <ErrorState message="The API is not reachable." />}
        {health.isSuccess && (
          <div className="health-row" data-testid="api-health">
            <Chip label={`API: ${health.data.status}`} color="success" size="small" />
            <Chip
              label={`Database: ${health.data.db}`}
              color={health.data.db === 'ok' ? 'success' : 'error'}
              size="small"
            />
          </div>
        )}
      </section>
    </Container>
  )
}
