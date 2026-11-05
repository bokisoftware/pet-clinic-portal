import { type Portal } from '../../../../api/generated';

export type Props = {
  portal: Portal;
  phone: boolean;
  onMenu: (open: boolean) => void;
  onActive: (active: boolean) => void;
};
