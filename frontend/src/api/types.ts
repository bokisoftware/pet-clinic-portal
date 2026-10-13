import type { paths } from './client.generated'

// Named aliases derived from the generated OpenAPI paths, so components and hooks never import the raw file.
type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never

export type Me = Json<paths['/api/v1/me']['get']['responses']['200']>
export type Clinic = Json<paths['/api/v1/clinics/{slug}']['get']['responses']['200']>
export type OpeningHours = Clinic['openingHours']
export type StaffMember = Json<paths['/api/v1/clinics/{slug}/staff']['get']['responses']['200']>[number]
export type Role = Me['role']
