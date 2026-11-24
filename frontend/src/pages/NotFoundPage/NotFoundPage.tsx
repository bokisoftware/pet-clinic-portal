import './NotFoundPage.css';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import { Link } from 'react-router';
import { PUBLIC } from '../../app/paths';

export function NotFoundPage() {
  return (
    <Container className="not-found-page" maxWidth="sm" data-testid="not-found-page">
      <Typography variant="h4" component="h1">
        Not found
      </Typography>
      <Button
        className="home"
        component={Link}
        to={PUBLIC.clinicLogin}
        variant="outlined"
        data-testid="home-button"
      >
        Home
      </Button>
    </Container>
  );
}
