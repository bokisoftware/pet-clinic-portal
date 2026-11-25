import './GuideRunner.css';
import { DOCK_ID } from './GuideRunner.constants';
import { useGuide } from './GuideRunner.hooks';
import type { Props } from './GuideRunner.types';
import { RunningGuide } from './RunningGuide';

export function GuideRunner({ portal, onMenu }: Props) {
  const guide = useGuide(portal);
  const running = guide.running;
  return (
    <>
      <div id={DOCK_ID} className="guide-dock" aria-hidden="true" />
      {running && (
        <RunningGuide
          key={`${running.tutorial.id}:${String(running.run)}`}
          tutorial={running.tutorial}
          steps={running.steps}
          start={running.index}
          portal={portal}
          place={guide.place}
          onMenu={onMenu}
          onEnd={guide.end}
        />
      )}
    </>
  );
}
