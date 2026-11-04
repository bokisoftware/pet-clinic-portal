import type { AddClientBody, Client, Patient } from '../../../../api/generated/portal';

export type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (patient: Patient) => void;
};

export type NewClientOption = { newClient: true; inputValue: string };

export type ClientOption = Client | NewClientOption;

export type ClientField = { name: keyof AddClientBody; label: string; type: string; testId: string };
