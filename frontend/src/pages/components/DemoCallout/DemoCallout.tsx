import './DemoCallout.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import RocketIcon from '@mui/icons-material/RocketLaunchOutlined';
import { Link as RouterLink } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { getDemoConfigOptions } from '../../../api/generated/@tanstack/react-query.gen';
import { PUBLIC } from '../../../app/paths';

export function DemoCallout() {
  const config = useQuery({ ...getDemoConfigOptions(), staleTime: Infinity, retry: 1 });
  if (!config.data?.enabled) return null;
  return (
    <Paper variant="outlined" className="demo-callout" data-testid="demo-callout">
      <Typography variant="subtitle2" component="p" className="title">
        See it without an account
      </Typography>
      <Typography variant="body2" className="body">
        One click opens a practice clinic with patients and a year of history. Look around as the vet, the pet
        owner or the admin. There is nothing to fill in.
      </Typography>
      <div className="row">
        <Button
          component={RouterLink}
          to={PUBLIC.demo}
          variant="contained"
          size="small"
          startIcon={<RocketIcon />}
          data-testid="try-demo-button"
        >
          Open the demo
        </Button>
        <Link component={RouterLink} to={PUBLIC.demoHow} variant="body2" data-testid="how-demo-works-link">
          How it works
        </Link>
      </div>
    </Paper>
  );
}
