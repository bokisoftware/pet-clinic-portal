import type { NavItem } from '../AppShell.types';

export type Props = {
  nav: NavItem[];
  rail: boolean;
  large: boolean;
  onNavigate: () => void;
};
