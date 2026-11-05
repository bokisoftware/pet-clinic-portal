import './PortalTour.css';
import { Tour } from './Tour';
import type { Props } from './PortalTour.types';

export function PortalTour({ tour, phone }: Props) {
  if (tour.index === null) return null;
  return (
    <div className="portal-tour">
      <Tour
        key={tour.index}
        steps={tour.steps}
        index={tour.index}
        onIndex={tour.show}
        onFinish={tour.finish}
        onSkip={tour.skip}
        docked={phone}
      />
    </div>
  );
}
