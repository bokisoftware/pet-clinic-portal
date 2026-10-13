import { Type, type Static } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import '../../../validation.js' // registers the date-time format used by the argument schemas
import type { ToolSpec } from '../../provider.js'

// Section 7, admin analytics: five read-only tools. They call repositories through an interface the service
// provides; the model never writes SQL. Every tool takes an optional clinicId.

const Range = {
  clinicId: Type.Optional(Type.String({ description: 'Clinic id; omit for all clinics' })),
  from: Type.Optional(
    Type.String({ format: 'date-time', description: 'Start of the range (inclusive), ISO date-time' }),
  ),
  to: Type.Optional(
    Type.String({ format: 'date-time', description: 'End of the range (exclusive), ISO date-time' }),
  ),
}

const CountArgs = Type.Object({
  ...Range,
  status: Type.Optional(
    Type.Union([
      Type.Literal('requested'),
      Type.Literal('confirmed'),
      Type.Literal('completed'),
      Type.Literal('cancelled'),
      Type.Literal('no_show'),
    ]),
  ),
})
const RangeArgs = Type.Object(Range)
const ByVetArgs = Type.Object({ ...Range, clinicId: Type.String({ description: 'Clinic id (required)' }) })

export type RangeFilter = { clinicId?: string; from?: Date; to?: Date }

/** What the tools read from; AdminService fulfils it with repositories. */
export interface AnalyticsSource {
  countAppointments(filters: RangeFilter & { status?: Static<typeof CountArgs>['status'] }): Promise<number>
  noShowRate(filters: RangeFilter): Promise<{ completed: number; noShow: number; rate: number }>
  appointmentsByVet(
    clinicId: string,
    range: Omit<RangeFilter, 'clinicId'>,
  ): Promise<{ vetUserId: string; vetDisplayName: string; count: number }[]>
  patientsByClinic(
    range: Omit<RangeFilter, 'clinicId'>,
  ): Promise<{ clinicId: string; clinicName: string; count: number }[]>
  revenueProxy(
    filters: RangeFilter,
  ): Promise<{ completedAppointments: number; totalMinutes: number; proxy: number }>
}

export const ANALYTICS_TOOL_SPECS: ToolSpec[] = [
  {
    name: 'countAppointments',
    description: 'Number of appointments, optionally filtered by clinic, status and date range.',
    parameters: CountArgs,
  },
  {
    name: 'noShowRate',
    description: 'No-show rate: no_show / (completed + no_show), optionally by clinic and date range.',
    parameters: RangeArgs,
  },
  {
    name: 'appointmentsByVet',
    description: 'Appointments per vet for one clinic and date range.',
    parameters: ByVetArgs,
  },
  {
    name: 'patientsByClinic',
    description: 'Patients registered per clinic, optionally within a date range.',
    parameters: RangeArgs,
  },
  {
    name: 'revenueProxy',
    description: 'Revenue proxy: completed appointments × their duration in minutes.',
    parameters: RangeArgs,
  },
]

function toRange(args: { clinicId?: string; from?: string; to?: string }): RangeFilter {
  const out: RangeFilter = {}
  if (args.clinicId) out.clinicId = args.clinicId
  if (args.from) out.from = new Date(args.from)
  if (args.to) out.to = new Date(args.to)
  return out
}

/** Runs one tool by name with the model's arguments; invalid arguments come back as an error object for the model. */
export async function runAnalyticsTool(
  source: AnalyticsSource,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case 'countAppointments': {
      if (!Value.Check(CountArgs, args))
        return { error: 'invalid arguments', expected: 'clinicId?, from?, to?, status?' }
      const { status, ...rest } = args
      return { count: await source.countAppointments(status ? { ...toRange(rest), status } : toRange(rest)) }
    }
    case 'noShowRate':
      if (!Value.Check(RangeArgs, args))
        return { error: 'invalid arguments', expected: 'clinicId?, from?, to?' }
      return source.noShowRate(toRange(args))
    case 'appointmentsByVet': {
      if (!Value.Check(ByVetArgs, args))
        return { error: 'invalid arguments', expected: 'clinicId, from?, to?' }
      const { clinicId, ...rest } = args
      return { byVet: await source.appointmentsByVet(clinicId, toRange(rest)) }
    }
    case 'patientsByClinic':
      if (!Value.Check(RangeArgs, args)) return { error: 'invalid arguments', expected: 'from?, to?' }
      return { byClinic: await source.patientsByClinic(toRange(args)) }
    case 'revenueProxy':
      if (!Value.Check(RangeArgs, args))
        return { error: 'invalid arguments', expected: 'clinicId?, from?, to?' }
      return source.revenueProxy(toRange(args))
    default:
      return { error: `unknown tool ${name}` }
  }
}
