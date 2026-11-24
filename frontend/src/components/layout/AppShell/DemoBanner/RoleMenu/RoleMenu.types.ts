import type { DemoRole } from '../../../../../api/generated';

export type Props = {
  anchor: HTMLElement | null;
  current: DemoRole;
  onClose: () => void;
  onChoose: (role: DemoRole) => void;
};
