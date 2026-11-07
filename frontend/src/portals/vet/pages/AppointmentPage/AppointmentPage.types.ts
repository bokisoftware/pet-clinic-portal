export type AppointmentTab = 'brief' | 'visit-notes' | 'invoice' | 'files';

export type AppointmentActions = {
  busy: boolean;
  failure: unknown;
  reset: () => void;
  confirm: () => void;
  complete: () => void;
  noShow: () => void;
  cancel: (reason: string, onCancelled: () => void) => void;
};
