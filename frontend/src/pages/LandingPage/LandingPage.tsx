import './LandingPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import { useHealth } from '../../api/hooks/useHealth'
import { LoadingState } from '../../components/LoadingState'
import { ErrorState } from '../../components/ErrorState'

export function LandingPage() {
  const health = useHealth()

  return (
    <Container className="landing-page" maxWidth="md" data-testid="landing-page">
      <Typography className="title" variant="h3" component="h1">
        Pet Portal
      </Typography>
      <Typography className="subtitle" variant="body1">
        One portal for owners, vets and clinic admins.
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
