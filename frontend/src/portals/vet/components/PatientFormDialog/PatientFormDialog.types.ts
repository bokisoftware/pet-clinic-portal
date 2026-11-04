import type { Client, Patient } from '../../../../api/generated/portal';

export type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (patient: Patient) => void;
};

export type NewClientOption = { newClient: true; inputValue: string };

export type ClientOption = Client | NewClientOption;
