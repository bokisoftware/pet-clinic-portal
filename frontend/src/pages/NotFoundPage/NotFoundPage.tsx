import './NotFoundPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <Container className="not-found-page" maxWidth="sm" data-testid="not-found-page">
      <Typography variant="h4" component="h1">
        Page not found
      </Typography>
      <Button className="home" component={Link} to="/" variant="outlined" data-testid="home-button">
        Back to start
      </Button>
    </Container>
  )
}
