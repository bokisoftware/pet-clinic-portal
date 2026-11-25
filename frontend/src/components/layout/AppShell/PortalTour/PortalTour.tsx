import './PortalTour.css';
import { useMemo } from 'react';
import { EVENTS, Joyride, STATUS, type EventData } from 'react-joyride';
import { TOUR_OPTIONS, TOUR_STYLES } from './PortalTour.constants';
import { joyrideSteps } from './PortalTour.helpers';
import type { Props } from './PortalTour.types';
import { TourCard } from './TourCard';

export function PortalTour({ tour, onMenu }: Props) {
  const steps = useMemo(() => joyrideSteps(tour.steps, onMenu), [tour.steps, onMenu]);
  if (!tour.running) return null;

  function onEvent(event: EventData) {
    if (event.type !== EVENTS.TOUR_END) return;
    void onMenu(false);
    if (event.status === STATUS.SKIPPED) tour.leave();
    else tour.finish();
  }

  return (
    <Joyride
      key={tour.run}
      run
      continuous
      steps={steps}
      tooltipComponent={TourCard}
      options={TOUR_OPTIONS}
      styles={TOUR_STYLES}
      onEvent={onEvent}
    />
  );
}
