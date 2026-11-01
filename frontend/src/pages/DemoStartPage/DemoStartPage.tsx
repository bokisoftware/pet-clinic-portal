import './DemoStartPage.css'
import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import ClinicIcon from '@mui/icons-material/LocalHospitalOutlined'
import SwapIcon from '@mui/icons-material/SwapHorizOutlined'
import ResetIcon from '@mui/icons-material/RestartAltOutlined'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { useDemoConfig } from '../../api/hooks/useDemo'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { TurnstileWidget } from '../../components/TurnstileWidget'

type Props = { reason?: string | undefined }

export function DemoStartPage({ reason }: Props) {
  const config = useDemoConfig()
  const { status, user, startDemo } = useAuth()
  const navigate = useNavigate()
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'authenticated' && user?.demo) return <Navigate to={homeFor(user)} replace />

  const siteKey = config.data?.turnstileSiteKey ?? null
  const resetHour = String(config.data?.resetHourUtc ?? 3).padStart(2, '0')

  async function start() {
    setBusy(true)
    setError(null)
    try {
      const me = await startDemo(token ?? undefined)
      void navigate(homeFor(me), { replace: true })
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'The demo could not start. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="demo-start-page" data-testid="demo-start-page">
      <Container maxWidth="sm">
        <Card className="card">
          <Typography className="brand" component="p">
            <PetsIcon fontSize="small" />
            Pet Portal
          </Typography>
          <Typography className="title" variant="h4" component="h1">
            Try the demo
          </Typography>
          {reason && (
            <Alert severity="info" data-testid="demo-start-reason">
              {reason}
            </Alert>
          )}
          <List className="points" disablePadding>
            <ListItem disableGutters>
              <ListItemIcon>
                <ClinicIcon />
              </ListItemIcon>
              <ListItemText
                primary="Your own private clinic"
                secondary="Two vets, pet owners and a year of visits, records and invoices. Nobody else sees your changes."
              />
            </ListItem>
            <ListItem disableGutters>
              <ListItemIcon>
                <SwapIcon />
              </ListItemIcon>
              <ListItemText
                primary="Play both sides"
                secondary="You start as the vet. Switch to the pet owner at any time from the banner."
              />
            </ListItem>
            <ListItem disableGutters>
              <ListItemIcon>
                <ResetIcon />
              </ListItemIcon>
              <ListItemText
                primary={`Resets every night at ${resetHour}:00 UTC`}
                secondary="The clinic is yours for two hours after your last click."
              />
            </ListItem>
          </List>
          <Alert severity="warning" className="notice" data-testid="demo-notice">
            A non-commercial demonstration with fictional data. Don't enter real personal or medical
            information. Payments are simulated and no email is ever sent.
          </Alert>
          {siteKey && <TurnstileWidget siteKey={siteKey} onToken={setToken} />}
          {error && (
            <Alert severity="error" data-testid="demo-start-error">
              {error}
            </Alert>
          )}
          <Button
            variant="contained"
            size="large"
            onClick={() => void start()}
            disabled={busy || (siteKey !== null && token === null)}
            data-testid="start-demo-button"
          >
            {busy ? 'Preparing your clinic' : 'Start the demo'}
          </Button>
          <Typography variant="body2" className="hint">
            <Link component={RouterLink} to="/privacy" data-testid="privacy-link">
              Privacy
            </Link>
          </Typography>
        </Card>
      </Container>
    </div>
  )
}
