export type Sheet = { open: boolean; key: number; show: () => void; hide: () => void };

export type SheetFor<T> = {
  open: boolean;
  value: T | null;
  key: number;
  show: (value: T) => void;
  hide: () => void;
};

export type SheetState<T> = { open: boolean; value: T | null; key: number };
