import './NotFoundPage.css';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import BackIcon from '@mui/icons-material/ArrowBack';
import { Link, useNavigate } from 'react-router';
import { PUBLIC } from '../../app/paths';
import { PublicPage } from '../../components/layout/PublicPage';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <PublicPage className="not-found-page" testId="not-found-page">
      <Typography className="code" component="p" aria-hidden="true">
        404
      </Typography>
      <Typography variant="h5" component="h1">
        Page not found
      </Typography>
      <Typography variant="body2" className="hint">
        This address does not lead anywhere. The link may be old, or the address was mistyped.
      </Typography>
      <div className="actions">
        <Button variant="contained" component={Link} to={PUBLIC.clinicLogin} data-testid="home-button">
          Home
        </Button>
        <Button
          variant="outlined"
          startIcon={<BackIcon />}
          onClick={() => void navigate(-1)}
          data-testid="back-button"
        >
          Go back
        </Button>
      </div>
    </PublicPage>
  );
}
