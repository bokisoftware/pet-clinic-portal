import type { Portal } from '../../../../../api/generated';

export type Props = {
  anchor: HTMLElement | null;
  portal: Portal;
  onClose: () => void;
  onScenarios: () => void;
  onEvents: () => void;
};
