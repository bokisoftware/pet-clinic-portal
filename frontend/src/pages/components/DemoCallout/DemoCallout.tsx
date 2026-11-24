import './DemoCallout.css';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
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
        Explore the demo
      </Typography>
      <Typography variant="body2" className="body">
        A made-up clinic you can look around as the vet, the pet owner or the admin. Nothing you do there
        touches real data.
      </Typography>
      <div className="row">
        <Button
          component={RouterLink}
          to={PUBLIC.demo}
          variant="contained"
          size="small"
          data-testid="open-demo-button"
        >
          Open the demo
        </Button>
        <Link component={RouterLink} to={PUBLIC.demoHow} variant="body2" data-testid="how-demo-works-link">
          How the demo works
        </Link>
      </div>
    </Paper>
  );
}
