import './ScenariosPanel.css';
import { useState, useSyncExternalStore } from 'react';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import DoneIcon from '@mui/icons-material/CheckCircle';
import ChevronIcon from '@mui/icons-material/ChevronRight';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  getDemoScenarioProgressOptions,
  getDemoSessionOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../../../auth/useAuth';
import { clientTicks, scenarioHref, SCENARIOS, subscribeScenarios } from '../../../../../lib/scenarios';
import type { ScenarioStep } from '../../../../../lib/scenarios.types';
import type { Props } from './ScenariosPanel.types';
import { ROLE_HINTS } from './ScenariosPanel.constants';

export function ScenariosPanel({ open, onClose }: Props) {
  const server = useQuery({ ...getDemoScenarioProgressOptions(), enabled: open, refetchInterval: 15_000 });
  const local = useSyncExternalStore(subscribeScenarios, clientTicks, clientTicks);
  const done = (key: string) => server.data?.[key] === true || local[key] === true;
  const { user, switchDemo } = useAuth();
  const session = useQuery({ ...getDemoSessionOptions(), enabled: open && user?.demo === true });
  const navigate = useNavigate();
  const [going, setGoing] = useState<string | null>(null);

  async function go(step: ScenarioStep) {
    const slug = session.data?.clinicSlug ?? user?.clinicSlug;
    if (!slug) return;
    setGoing(step.key);
    try {
      const me = user?.role === step.role ? user : await switchDemo(step.role);
      onClose();
      void navigate(scenarioHref(step, { clinicSlug: slug, clinicId: me?.clinicId ?? null }));
    } finally {
      setGoing(null);
    }
  }

  return (
    <Drawer anchor="right" open={open} onClose={onClose} classes={{ paper: 'scenarios-panel' }}>
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          Things to try
        </Typography>
        <IconButton aria-label="Close things to try" onClick={onClose} data-testid="scenarios-close">
          <CloseIcon />
        </IconButton>
      </Stack>
      <Typography variant="body2" className="intro">
        Tap a step to go there. Each one ticks itself off when you have done it.
      </Typography>
      {SCENARIOS.map((scenario) => {
        const finished = scenario.steps.every((step) => done(step.key));
        return (
          <section key={scenario.id} className="scenario" data-testid={`scenario-${scenario.id}`}>
            <Typography variant="subtitle1" component="h3" className="title">
              {scenario.title}
              {finished && <span className="finished">{'\u00a0·\u00a0done'}</span>}
            </Typography>
            <Typography variant="body2" className="summary">
              {scenario.summary}
            </Typography>
            <List dense disablePadding>
              {scenario.steps.map((step, index) => (
                <ListItem key={step.key} disablePadding>
                  <ListItemButton
                    className="step"
                    disabled={going !== null}
                    onClick={() => void go(step)}
                    data-testid={`scenario-step-${step.key}`}
                    data-done={done(step.key)}
                  >
                    <ListItemIcon className="icon">
                      {done(step.key) ? (
                        <DoneIcon color="success" fontSize="small" titleAccess="Done" />
                      ) : (
                        <span className="number" aria-hidden="true">
                          {index + 1}
                        </span>
                      )}
                    </ListItemIcon>
                    <ListItemText primary={step.label} secondary={ROLE_HINTS[step.role]} />
                    <ChevronIcon className="chevron" fontSize="small" />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </section>
        );
      })}
    </Drawer>
  );
}
