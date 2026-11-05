import type { AddClientBody } from '../../../../api/generated';
import type { ClientField, ClientOption } from './PatientFormDialog.types';
import { createFilterOptions } from '@mui/material/Autocomplete';

export const EMPTY_CLIENT: AddClientBody = { displayName: '', email: '', phone: '' };

export const CLIENT_FIELDS: ClientField[] = [
  { name: 'displayName', label: 'Client name', type: 'text', testId: 'client-name-input' },
  { name: 'email', label: 'Email', type: 'email', testId: 'client-email-input' },
  { name: 'phone', label: 'Phone', type: 'tel', testId: 'client-phone-input' },
];

export const filterClients = createFilterOptions<ClientOption>({
  stringify: (option) =>
    'newClient' in option ? '' : `${option.displayName} ${option.email} ${option.phone}`,
});
