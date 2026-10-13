import { Type } from '@sinclair/typebox'
import { Id, Nullable } from './common.schema.js'

const Hours = Nullable(
  Type.Object({
    open: Type.String({ pattern: '^\\d{2}:\\d{2}$' }),
    close: Type.String({ pattern: '^\\d{2}:\\d{2}$' }),
  }),
)

export const OpeningHoursSchema = Type.Object(
  { mon: Hours, tue: Hours, wed: Hours, thu: Hours, fri: Hours, sat: Hours, sun: Hours },
  { $id: 'OpeningHours' },
)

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
  { $id: 'Clinic' },
)

export const ClinicListResponse = Type.Array(ClinicResponse)

export const SlugParams = Type.Object({ slug: Type.String({ minLength: 1 }) })

export const StaffMemberResponse = Type.Object(
  {
    id: Id,
    displayName: Type.String(),
    specialties: Type.Array(Type.String()),
  },
  { $id: 'StaffMember' },
)

export const StaffListResponse = Type.Array(StaffMemberResponse)
