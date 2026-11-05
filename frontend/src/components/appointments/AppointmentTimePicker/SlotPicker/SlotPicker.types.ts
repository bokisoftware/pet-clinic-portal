import type { Slot } from '../../../../api/generated';

export type Props = {
  slots: Slot[] | undefined;
  isPending: boolean;
  value: string | undefined;
  timeZone?: string | undefined;
  onChange: (startsAt: string) => void;
};
