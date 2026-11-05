import type { Values } from './PasswordSection.types';
import { zChangePasswordBody } from '../../../../../api/generated/zod.gen';
import * as z from 'zod';

export const EMPTY: Values = { currentPassword: '', newPassword: '', repeat: '' };

export const PASSWORD_FORM = zChangePasswordBody
  .extend({ repeat: z.string() })
  .refine((values) => values.repeat === values.newPassword, { path: ['repeat'], message: 'Does not match' });
