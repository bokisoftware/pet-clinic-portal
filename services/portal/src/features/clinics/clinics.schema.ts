import { Type } from '@sinclair/typebox';
import { DEFAULT_DURATION_MINUTES } from '../../common/booking.js';
import { ClinicSlug, DateOnly, DateTimeOut, Id, Nullable } from '../../common/schema.js';

const Hours = Nullable(
  Type.Object(
    {
      open: Type.String({ pattern: '^\\d{2}:\\d{2}$' }),
      close: Type.String({ pattern: '^\\d{2}:\\d{2}$' }),
    },
    { title: 'DayHours' },
  ),
);

export const OpeningHoursSchema = Type.Object(
  { mon: Hours, tue: Hours, wed: Hours, thu: Hours, fri: Hours, sat: Hours, sun: Hours },
  { title: 'OpeningHours' },
);

export const ClinicResponse = Type.Object(
  {
    id: Id,
    slug: Type.String(),
    name: Type.String(),
    address: Type.String(),
    timezone: Type.String(),
    openingHours: OpeningHoursSchema,
    isActive: Type.Boolean(),
  },
  { title: 'Clinic' },
);

export const SlugParams = Type.Object({ slug: ClinicSlug });
export const StaffParams = Type.Object({ id: Id, userId: Id });

const ClinicFields = Type.Object({
  slug: Type.String({ minLength: 2, maxLength: 60, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' }),
  name: Type.String({ minLength: 1, maxLength: 120 }),
  address: Type.String({ minLength: 1, maxLength: 240 }),
  timezone: Type.String({ minLength: 1, maxLength: 64 }),
  openingHours: OpeningHoursSchema,
});

export const CreateClinicBody = Type.Object(ClinicFields.properties, { title: 'CreateClinicBody' });

export const UpdateClinicBody = Type.Partial(ClinicFields, { title: 'UpdateClinicBody' });

export const DeactivateClinicResponse = Type.Object(
  {
    clinic: ClinicResponse,
    deactivatedUsers: Type.Integer(),
    cancelledAppointments: Type.Integer(),
  },
  { title: 'DeactivateClinicResult' },
);

export const StaffMemberResponse = Type.Object(
  {
    id: Id,
    displayName: Type.String(),
    specialties: Type.Array(Type.String()),
  },
  { title: 'StaffMember' },
);

export const StaffListResponse = Type.Array(StaffMemberResponse);

export const StaffDetailResponse = Type.Object(
  {
    id: Id,
    displayName: Type.String(),
    specialties: Type.Array(Type.String()),
    email: Type.String(),
    isActive: Type.Boolean(),
    isManager: Type.Boolean(),
    clinicId: Id,
  },
  { title: 'StaffDetail' },
);

export const CreateStaffBody = Type.Object(
  {
    email: Type.String({ format: 'email', maxLength: 254 }),
    password: Type.String({ minLength: 8, maxLength: 128 }),
    displayName: Type.String({ minLength: 1, maxLength: 120 }),
    specialties: Type.Optional(Type.Array(Type.String({ minLength: 1, maxLength: 60 }), { maxItems: 10 })),
    isManager: Type.Optional(Type.Boolean()),
  },
  { title: 'CreateStaffMemberBody' },
);

export const UpdateStaffBody = Type.Object(
  {
    displayName: Type.Optional(Type.String({ minLength: 1, maxLength: 120 })),
    specialties: Type.Optional(Type.Array(Type.String({ minLength: 1, maxLength: 60 }), { maxItems: 10 })),
    isManager: Type.Optional(Type.Boolean()),
  },
  { title: 'UpdateStaffMemberBody' },
);

export const TeamResponse = Type.Array(StaffDetailResponse);

export const DeactivateStaffResponse = Type.Object(
  {
    staff: StaffDetailResponse,
    cancelledAppointments: Type.Integer(),
  },
  { title: 'DeactivateStaffMemberResult' },
);

export const AvailabilityQuery = Type.Object({
  vetUserId: Id,
  date: DateOnly,
  durationMinutes: Type.Optional(Type.Integer({ default: DEFAULT_DURATION_MINUTES })),
});

export const SlotSchema = Type.Object({ startsAt: DateTimeOut, endsAt: DateTimeOut }, { title: 'Slot' });

export const AvailabilityResponse = Type.Object(
  {
    date: DateOnly,
    timezone: Type.String(),
    vetUserId: Id,
    durationMinutes: Type.Integer(),
    slots: Type.Array(SlotSchema),
  },
  { title: 'Availability' },
);
