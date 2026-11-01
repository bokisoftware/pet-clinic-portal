import './ScenariosPanel.css'
import { useSyncExternalStore } from 'react'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DoneIcon from '@mui/icons-material/CheckCircle'
import TodoIcon from '@mui/icons-material/RadioButtonUnchecked'
import { useScenarioProgress } from '../../api/hooks/useDemo'
import { clientTicks, SCENARIOS, subscribeScenarios } from '../../lib/scenarios'

type Props = { open: boolean; onClose: () => void }

export function ScenariosPanel({ open, onClose }: Props) {
  const server = useScenarioProgress(open)
  const local = useSyncExternalStore(subscribeScenarios, clientTicks, clientTicks)
  const done = (key: string) => server.data?.[key] === true || local[key] === true

  return (
    <Drawer anchor="right" open={open} onClose={onClose} classes={{ paper: 'scenarios-panel' }}>
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          Guided scenarios
        </Typography>
        <IconButton aria-label="Close the scenarios" onClick={onClose} data-testid="scenarios-close">
          <CloseIcon />
        </IconButton>
      </Stack>
      <Typography variant="body2" className="intro">
        Each one ticks itself off as you go. Switch between the vet and the pet owner from the banner.
      </Typography>
      {SCENARIOS.map((scenario) => {
        const finished = scenario.steps.every((step) => done(step.key))
        return (
          <section key={scenario.id} className="scenario" data-testid={`scenario-${scenario.id}`}>
            <Typography variant="subtitle1" component="h3" className="title">
              {scenario.title}
              {finished && <span className="finished"> · done</span>}
            </Typography>
            <Typography variant="body2" className="summary">
              {scenario.summary}
            </Typography>
            <List dense disablePadding>
              {scenario.steps.map((step) => (
                <ListItem
                  key={step.key}
                  disableGutters
                  data-testid={`scenario-step-${step.key}`}
                  data-done={done(step.key)}
                >
                  <ListItemIcon className="icon">
                    {done(step.key) ? (
                      <DoneIcon color="success" fontSize="small" titleAccess="Done" />
                    ) : (
                      <TodoIcon fontSize="small" titleAccess="Not done yet" />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={step.label}
                    secondary={step.role === 'vet' ? 'As the vet' : 'As the pet owner'}
                  />
                </ListItem>
              ))}
            </List>
          </section>
        )
      })}
    </Drawer>
  )
}
