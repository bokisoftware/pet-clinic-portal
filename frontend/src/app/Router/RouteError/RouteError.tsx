import './RouteError.css';
import { useEffect } from 'react';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { reportError } from '../../../lib/errorTracking';

export function RouteError() {
  const error = useRouteError();

  useEffect(() => {
    if (!isRouteErrorResponse(error)) reportError(error);
  }, [error]);

  return (
    <Container className="route-error" maxWidth="sm" data-testid="route-error">
      <Typography variant="h5" component="h1">
        Something went wrong
      </Typography>
      <Typography variant="body1" className="route-error-text">
        This page stopped working. Reloading usually fixes it.
      </Typography>
      <Button variant="contained" onClick={() => window.location.reload()} data-testid="route-error-reload">
        Reload
      </Button>
    </Container>
  );
}
