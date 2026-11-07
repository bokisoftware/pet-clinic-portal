export type Sheet = { open: boolean; key: string; show: () => void; hide: () => void };

export type SheetFor<T> = {
  open: boolean;
  value: T | null;
  key: string;
  show: (value: T) => void;
  hide: () => void;
};

export type SheetState<T> = { open: boolean; value: T | null; opened: number };
