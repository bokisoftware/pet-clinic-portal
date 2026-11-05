import type { Field } from './RegisterPage.types';

export const FIELDS: Field[] = [
  {
    name: 'displayName',
    label: 'Name',
    type: 'text',
    autoComplete: 'name',
    testId: 'display-name-input',
  },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', testId: 'email-input' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', testId: 'phone-input' },
  {
    name: 'password',
    label: 'Password (8+ characters)',
    type: 'password',
    autoComplete: 'new-password',
    testId: 'password-input',
  },
];
