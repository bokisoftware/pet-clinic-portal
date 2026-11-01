import './DemoCallout.css'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import RocketIcon from '@mui/icons-material/RocketLaunchOutlined'
import { Link as RouterLink } from 'react-router'
import { useDemoConfig } from '../../api/hooks/useDemo'

export function DemoCallout() {
  const config = useDemoConfig()
  if (!config.data?.enabled) return null
  return (
    <Paper variant="outlined" className="demo-callout" data-testid="demo-callout">
      <div className="text">
        <Typography variant="subtitle2" component="p" className="title">
          New here? Try the demo
        </Typography>
        <Typography variant="body2" className="body">
          The quickest way to get to know the app: your own private clinic with patients and history, no
          sign-up. Switch between the vet and the pet owner at any time.
        </Typography>
      </div>
      <Button
        component={RouterLink}
        to="/demo"
        variant="outlined"
        startIcon={<RocketIcon />}
        className="action"
        data-testid="try-demo-button"
      >
        Try the demo
      </Button>
    </Paper>
  )
}
