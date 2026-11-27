export type UploadKind = 'image' | 'file';

export type UploadTarget = {
  endpoint: string;
  method?: 'POST' | 'PUT';
  accept: string;
  maxBytes: number;
  maxFiles?: number;
  fields?: Record<string, string>;
  crop?: boolean;
  kind?: UploadKind;
};

export type Props = UploadTarget & {
  open: boolean;
  title: string;
  onClose: () => void;
  onDone?: () => void;
};

export type UppyHandlers = {
  demo: boolean;
  onRefused: () => void;
  onError: (message: string) => void;
};

export type UploadOutcome = { successful?: unknown[]; failed?: unknown[] };
