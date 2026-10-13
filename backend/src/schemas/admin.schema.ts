import { Type } from '@sinclair/typebox'
import { ClinicResponse } from './clinics.schema.js'

export const AdminClinicListResponse = Type.Array(ClinicResponse)
