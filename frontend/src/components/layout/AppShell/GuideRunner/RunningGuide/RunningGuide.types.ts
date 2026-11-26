import type { Portal, TutorialState } from '../../../../../api/generated';
import type { GuidePlace, GuideStep, Tutorial } from '../../../../../lib/guide.types';
import type { ShowMenu } from '../GuideRunner.types';

export type Props = {
  tutorial: Tutorial;
  steps: GuideStep[];
  start: number;
  portal: Portal;
  place: GuidePlace | null;
  onMenu: ShowMenu;
  onEnd: (state: TutorialState) => void;
};

export type StepData = { kind: 'show' | 'do'; tick: string; done: boolean; phone: boolean };

export type Arrive = (index: number) => Promise<void>;

export type StepSource = {
  tutorial: Tutorial;
  steps: GuideStep[];
  done: (tick: string) => boolean;
  arrive: Arrive;
  phone: boolean;
  missing: ReadonlySet<number>;
};
