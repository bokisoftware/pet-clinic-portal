import './DemoStartPage.css'
import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router'
import { errorMessage } from '../../api/client'
import { useDemoConfig } from '../../api/hooks/useDemo'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { TurnstileWidget } from '../../components/TurnstileWidget'
import { PublicPage } from '../../components/PublicPage'

export function DemoStartPage() {
  const config = useDemoConfig()
  const { status, user, startDemo } = useAuth()
  const navigate = useNavigate()
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'authenticated' && user?.demo) return <Navigate to={homeFor(user)} replace />

  const siteKey = config.data?.turnstileSiteKey ?? null

  async function start() {
    setBusy(true)
    setError(null)
    try {
      const me = await startDemo(token ?? undefined)
      void navigate(homeFor(me), { replace: true })
    } catch (failure) {
      setError(errorMessage(failure, 'The demo could not start. Try again.'))
      setBusy(false)
    }
  }

  return (
    <PublicPage className="demo-start-page" testId="demo-start-page" width="sm">
      <Typography className="title" variant="h4" component="h1">
        Try the demo
      </Typography>
      <Typography variant="body1" className="lead">
        Your own clinic with patients and history. No sign-up.
      </Typography>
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
        <Link component={RouterLink} to="/demo/how-it-works" data-testid="how-demo-works-link">
          How the demo works
        </Link>
        {' · '}
        <Link component={RouterLink} to="/" data-testid="demo-back-to-login">
          Log in instead
        </Link>
      </Typography>
    </PublicPage>
  )
}
