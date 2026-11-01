import './DemoBanner.css'
import { useEffect, useRef, useState } from 'react'
import Button from '@mui/material/Button'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import SwapIcon from '@mui/icons-material/SwapHorizOutlined'
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined'
import TourIcon from '@mui/icons-material/TourOutlined'
import ChecklistIcon from '@mui/icons-material/ChecklistOutlined'
import InfoIcon from '@mui/icons-material/InfoOutlined'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'
import { useDemoSession } from '../../api/hooks/useDemo'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import { markRoute } from '../../lib/scenarios'
import { requestTour, type TourPortal } from '../../lib/tours'
import { ScenariosPanel } from '../ScenariosPanel'

export function DemoBanner() {
  const { user, switchDemo } = useAuth()
  const navigate = useNavigate()
  const session = useDemoSession(user?.demo === true)
  const [switching, setSwitching] = useState(false)
  const [scenarios, setScenarios] = useState(false)
  const [help, setHelp] = useState<HTMLElement | null>(null)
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

  const portal: TourPortal = user.role
  const target = user.role === 'owner' ? 'vet' : 'owner'
  const ai = session.data
    ? session.data.aiExhausted
      ? 'AI used up'
      : `${session.data.aiCallsLeft} AI requests left`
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

  function choose(action: () => void) {
    setHelp(null)
    action()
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
      <Typography variant="body2" className="line">
        <span className="headline">Demo</span>
        {ai && (
          <span className="ai" data-testid="demo-ai-left">
            {' · '}
            {ai}
          </span>
        )}
      </Typography>
      <Stack direction="row" className="actions">
        <Button
          size="small"
          startIcon={<HelpIcon />}
          onClick={(event) => setHelp(event.currentTarget)}
          aria-haspopup="menu"
          data-testid="scenarios-button"
        >
          Help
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
      <Menu
        anchorEl={help}
        open={help !== null}
        onClose={() => setHelp(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        data-testid="help-menu"
      >
        <MenuItem onClick={() => choose(() => requestTour(portal))} data-testid="help-tour">
          <ListItemIcon>
            <TourIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Tour this portal</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => choose(() => setScenarios(true))} data-testid="help-scenarios">
          <ListItemIcon>
            <ChecklistIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Guided scenarios</ListItemText>
        </MenuItem>
        <MenuItem
          component={RouterLink}
          to="/demo/how-it-works"
          onClick={() => setHelp(null)}
          data-testid="help-how"
        >
          <ListItemIcon>
            <InfoIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>How the demo works</ListItemText>
        </MenuItem>
      </Menu>
      <ScenariosPanel open={scenarios} onClose={() => setScenarios(false)} />
    </Stack>
  )
}
