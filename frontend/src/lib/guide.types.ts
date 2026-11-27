import type { DemoRole } from '../api/generated';

export type GuideStepKind = 'show' | 'do';

export type GuideStep = {
  title: string;
  body: string;
  role: DemoRole;
  kind?: GuideStepKind;
  path?: string;
  under?: boolean;
  target?: string;
  inMenu?: boolean;
  tick?: string;
  demoBody?: string;
  demoOnly?: boolean;
  realOnly?: boolean;
  managerOnly?: boolean;
};

export type TutorialGroup = 'basics' | 'clinic' | 'owner' | 'admin' | 'ai';

export type Tutorial = {
  id: string;
  group: TutorialGroup;
  title: string;
  summary: string;
  demoOnly?: boolean;
  steps: GuideStep[];
};

export type GuidePlace = { clinicSlug: string; clinicId?: string | null };

export type GuideRun = { id: string; index: number; started: number };

export type Viewer = { demo: boolean; manager: boolean };
