import type { Portal, TutorialState } from '../../../../api/generated';
import type { GuidePlace, GuideStep, Tutorial } from '../../../../lib/guide.types';

export type ShowMenu = (open: boolean) => Promise<void>;

export type RunningTutorial = { tutorial: Tutorial; steps: GuideStep[]; index: number; run: number };

export type GuideState = {
  running: RunningTutorial | null;
  place: GuidePlace | null;
  end: (state: TutorialState) => void;
};

export type Props = { portal: Portal; onMenu: ShowMenu };
