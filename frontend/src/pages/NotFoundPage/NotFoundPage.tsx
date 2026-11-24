import './NotFoundPage.css';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import { Link } from 'react-router';
import { PUBLIC } from '../../app/paths';

import { PublicPage } from '../../components/layout/PublicPage/PublicPage';
export function NotFoundPage() {
  return (
    <PublicPage className="not-found-page" testId="not-found-page">
      <Typography className="title" variant="h4" component="h1">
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
    </PublicPage>
  );
}
