import './DemoBanner.css'
import { useEffect, useRef, useState } from 'react'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import SwapIcon from '@mui/icons-material/SwapHorizOutlined'
import ChecklistIcon from '@mui/icons-material/ChecklistOutlined'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'
import { useDemoSession } from '../../api/hooks/useDemo'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { markRoute } from '../../lib/scenarios'
import { ScenariosPanel } from '../ScenariosPanel'

function resetLabel(resetsAt: string | undefined): string {
  if (!resetsAt) return '03:00 UTC'
  const date = new Date(resetsAt)
  return `${String(date.getUTCHours()).padStart(2, '0')}:00 UTC`
}

export function DemoBanner() {
  const { user, switchDemo } = useAuth()
  const navigate = useNavigate()
  const session = useDemoSession(user?.demo === true)
  const [switching, setSwitching] = useState(false)
  const [scenarios, setScenarios] = useState(false)
  const { pathname } = useLocation()
  const phone = useMediaQuery('(max-width: 719px)', { noSsr: true })
  const root = useRef<HTMLElement | null>(null)
  const demo = user?.demo === true

  useEffect(() => {
    const element = root.current
    const style = document.documentElement.style
    if (!element) return
    const publish = () => style.setProperty('--demo-banner-height', `${element.offsetHeight}px`)
    publish()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish)
    observer?.observe(element)
    return () => {
      observer?.disconnect()
      style.removeProperty('--demo-banner-height')
    }
  }, [demo])

  useEffect(() => {
    if (user?.demo) markRoute(pathname)
  }, [pathname, user?.demo])

  if (!user?.demo) return null

  const target = user.role === 'owner' ? 'vet' : 'owner'
  const ai = session.data
    ? session.data.aiExhausted
      ? phone
        ? 'AI used up'
        : 'AI requests used up: AI features now give canned demo answers'
      : phone
        ? `AI left: ${session.data.aiCallsLeft}`
        : `AI requests left: ${session.data.aiCallsLeft}`
    : null

  async function onSwitch() {
    setSwitching(true)
    try {
      const me = await switchDemo(target)
      void navigate(homeFor(me), { replace: true })
    } finally {
      setSwitching(false)
    }
  }

  return (
    <Stack
      component="aside"
      ref={root}
      direction="row"
      className="demo-banner"
      data-testid="demo-banner"
      aria-label="Demo"
    >
      {phone ? (
        <Typography variant="body2" className="compact">
          <span className="headline">Demo clinic</span>
          {ai && (
            <span className="ai" data-testid="demo-ai-left">
              {' · '}
              {ai}
            </span>
          )}
        </Typography>
      ) : (
        <Stack className="text">
          <Typography variant="body2" className="headline">
            Private demo clinic{session.data ? `: ${session.data.clinicName}` : ''}
          </Typography>
          <Typography variant="body2" className="detail">
            Fictional data, resets nightly at {resetLabel(session.data?.resetsAt)}, payments are simulated.
            {ai && (
              <span className="ai" data-testid="demo-ai-left">
                {' '}
                {ai}.
              </span>
            )}{' '}
            <Link component={RouterLink} to="/privacy" className="privacy">
              Privacy
            </Link>
          </Typography>
        </Stack>
      )}
      <Stack direction="row" className="actions">
        <Button
          size="small"
          startIcon={<ChecklistIcon />}
          onClick={() => setScenarios(true)}
          data-testid="scenarios-button"
        >
          {phone ? 'Guide' : 'Scenarios'}
        </Button>
        <Button
          variant="outlined"
          size="small"
          startIcon={<SwapIcon />}
          onClick={() => void onSwitch()}
          disabled={switching}
          data-testid="demo-switch-button"
        >
          {target === 'owner' ? (phone ? 'Owner' : 'View as pet owner') : phone ? 'Vet' : 'View as vet'}
        </Button>
      </Stack>
      <ScenariosPanel open={scenarios} onClose={() => setScenarios(false)} />
    </Stack>
  )
}
