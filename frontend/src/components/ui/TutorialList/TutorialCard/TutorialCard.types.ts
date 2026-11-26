import type { GuideStep, Tutorial } from '../../../../lib/guide.types';

export type Props = {
  tutorial: Tutorial;
  steps: GuideStep[];
  ticks: boolean[];
  roles: boolean;
  onStart: (index?: number) => void;
};
