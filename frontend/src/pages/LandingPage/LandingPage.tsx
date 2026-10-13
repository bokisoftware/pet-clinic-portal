import './LandingPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import { Link as RouterLink } from 'react-router'

// Welcome page. One way in: Login. Clinics are not listed and administration is not advertised (ADR 0009).
export function LandingPage() {
  return (
    <div className="landing-page" data-testid="landing-page">
      <Container className="hero" maxWidth="sm">
        <Typography className="eyebrow" variant="overline">
          Pet Portal
        </Typography>
        <Typography className="title" variant="h2" component="h1">
          Welcome to Pet Portal
        </Typography>
        <Typography className="lead" variant="h6" component="p">
          Your pet's records, vaccinations and appointments, shared with your clinic.
        </Typography>
        <Button
          className="cta"
          variant="contained"
          size="large"
          component={RouterLink}
          to="/login"
          data-testid="login-link"
        >
          Login
        </Button>
      </Container>
    </div>
  )
}
