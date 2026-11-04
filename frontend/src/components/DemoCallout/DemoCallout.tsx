import './DemoCallout.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import RocketIcon from '@mui/icons-material/RocketLaunchOutlined';
import { Link as RouterLink } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../api/generated/portal/@tanstack/react-query.gen';

export function DemoCallout() {
  const config = useQuery({ ...getDemoConfigOptions(), staleTime: Infinity, retry: 1 });
  if (!config.data?.enabled) return null;
  return (
    <Paper variant="outlined" className="demo-callout" data-testid="demo-callout">
      <Typography variant="subtitle2" component="p" className="title">
        New here? Try the demo
      </Typography>
      <Typography variant="body2" className="body">
        Your own private clinic with patients and a year of history, no sign-up. Switch between the vet and
        the pet owner at any time.
      </Typography>
      <div className="row">
        <Button
          component={RouterLink}
          to="/demo"
          variant="contained"
          size="small"
          startIcon={<RocketIcon />}
          data-testid="try-demo-button"
        >
          Try the demo
        </Button>
        <Link
          component={RouterLink}
          to="/demo/how-it-works"
          variant="body2"
          data-testid="how-demo-works-link"
        >
          How it works
        </Link>
      </div>
    </Paper>
  );
}
