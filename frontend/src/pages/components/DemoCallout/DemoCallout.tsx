import './DemoCallout.css';
import Button from '@mui/material/Button';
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
      <div className="row">
        <Button
          component={RouterLink}
          to={PUBLIC.demo}
          variant="outlined"
          size="small"
          data-testid="try-demo-button"
        >
          Explore a sample clinic
        </Button>
        <Typography variant="body2" className="note">
          No sign-up
        </Typography>
      </div>
    </Paper>
  );
}
