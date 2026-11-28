import { Type } from '@sinclair/typebox';
import { AdminClinicId, DateTimeOut, Id } from '../../common/schema.js';

export const ClientResponse = Type.Object(
  {
    id: Id,
    userId: Id,
    displayName: Type.String(),
    email: Type.String(),
    phone: Type.String(),
    portalActive: Type.Boolean(),
    petCount: Type.Integer(),
  },
  { title: 'Client' },
);

export const ClientListResponse = Type.Array(ClientResponse);

export const ClientsQuery = Type.Object({
  clinicId: AdminClinicId,
});

export const CreateClientBody = Type.Object(
  {
    displayName: Type.String({ minLength: 1, maxLength: 120 }),
    email: Type.String({ format: 'email', maxLength: 254 }),
    phone: Type.String({ minLength: 3, maxLength: 40 }),
  },
  { title: 'AddClientBody' },
);

export const ClientInviteResponse = Type.Object(
  {
    path: Type.String(),
    expiresAt: DateTimeOut,
  },
  { title: 'ClientInvite' },
);
