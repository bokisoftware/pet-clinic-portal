import './TutorialList.css';
import Typography from '@mui/material/Typography';
import { useAuth } from '../../../auth/useAuth';
import { GROUP_TITLES, GROUPS, stepsOf, stepTick, tutorialsFor } from '../../../lib/guide';
import { startTutorial } from '../../../lib/guide';
import { TutorialCard } from './TutorialCard';
import { useCallback, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDemoScenarioProgressOptions } from '../../../api/generated/@tanstack/react-query.gen';
import { clientTicks, subscribeScenarios } from '../../../lib/scenarios';

const PROGRESS_REFRESH_MS = 15_000;

function useTicks(): (tick: string) => boolean {
  const { user } = useAuth();
  const server = useQuery({
    ...getDemoScenarioProgressOptions(),
    enabled: user?.demo === true,
    refetchInterval: PROGRESS_REFRESH_MS,
  });
  const local = useSyncExternalStore(subscribeScenarios, clientTicks, clientTicks);
  const data = server.data;
  return useCallback((tick: string) => data?.[tick] === true || local[tick] === true, [data, local]);
}

export type Props = { onStart?: () => void };

export function TutorialList({ onStart }: Props) {
  const { user } = useAuth();
  const done = useTicks();
  if (!user) return null;
  const viewer = { demo: user.demo === true, manager: user.role === 'vet' && user.isManager };
  const tutorials = tutorialsFor(viewer, user.role);

  function start(id: string, index = 0) {
    onStart?.();
    startTutorial(id, index);
  }

  return (
    <div className="tutorial-list" data-testid="tutorial-list">
      {GROUPS.map((group) => {
        const inGroup = tutorials.filter((tutorial) => tutorial.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} className="group" aria-label={GROUP_TITLES[group]}>
            <Typography variant="overline" component="h3" className="group-title">
              {GROUP_TITLES[group]}
            </Typography>
            {inGroup.map((tutorial) => {
              const steps = stepsOf(tutorial, viewer);
              return (
                <TutorialCard
                  key={tutorial.id}
                  tutorial={tutorial}
                  steps={steps}
                  ticks={steps.map((step, index) => done(stepTick(tutorial, index, step)))}
                  roles={viewer.demo}
                  onStart={(index) => start(tutorial.id, index)}
                />
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
