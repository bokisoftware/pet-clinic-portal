import { Type } from '@sinclair/typebox';
import { Id, Nullable } from '../../common/schema.js';

export const AdministratorResponse = Type.Object(
  {
    id: Id,
    displayName: Type.String(),
    email: Type.String(),
    clinicId: Nullable(Id),
  },
  { title: 'Administrator' },
);

export const AdministratorListResponse = Type.Array(AdministratorResponse);

export const GrantAdministratorBody = Type.Object(
  {
    email: Type.String({ format: 'email', maxLength: 254 }),
  },
  { title: 'AddAdministratorBody' },
);
