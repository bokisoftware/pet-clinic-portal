import type { paths } from './client.generated'

// Named aliases derived from the generated OpenAPI paths, so components and hooks never import the raw file.
type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never

export type Me = Json<paths['/api/v1/me']['get']['responses']['200']>
export type Clinic = Json<paths['/api/v1/clinics/{slug}']['get']['responses']['200']>
export type OpeningHours = Clinic['openingHours']
export type StaffMember = Json<paths['/api/v1/clinics/{slug}/staff']['get']['responses']['200']>[number]
export type Role = Me['role']

export type Pet = Json<paths['/api/v1/pets/{id}']['get']['responses']['200']>
export type PetSpecies = Pet['species']
export type PetSex = Pet['sex']
export type CreatePetInput = NonNullable<
  paths['/api/v1/pets']['post']['requestBody']
>['content']['application/json']
export type UpdatePetInput = NonNullable<
  paths['/api/v1/pets/{id}']['patch']['requestBody']
>['content']['application/json']

export type Notification = Json<paths['/api/v1/notifications']['get']['responses']['200']>['items'][number]
export type NotificationKind = Notification['kind']
export type Appointment = Json<paths['/api/v1/appointments/{id}']['get']['responses']['200']>
export type AppointmentStatus = Appointment['status']

export type RecordItem = Json<paths['/api/v1/records/{id}']['get']['responses']['200']>
export type RecordKind = RecordItem['kind']
export type CreateRecordInput = NonNullable<
  paths['/api/v1/pets/{id}/records']['post']['requestBody']
>['content']['application/json']
export type Availability = Json<paths['/api/v1/clinics/{slug}/availability']['get']['responses']['200']>
export type Slot = Availability['slots'][number]
export type CreateAppointmentInput = NonNullable<
  paths['/api/v1/appointments']['post']['requestBody']
>['content']['application/json']

export type Patient = Json<paths['/api/v1/patients/{id}']['get']['responses']['200']>

export type CreateClinicInput = NonNullable<
  paths['/api/v1/clinics']['post']['requestBody']
>['content']['application/json']
export type UpdateClinicInput = NonNullable<
  paths['/api/v1/clinics/{id}']['patch']['requestBody']
>['content']['application/json']
export type CreateStaffInput = NonNullable<
  paths['/api/v1/clinics/{id}/staff']['post']['requestBody']
>['content']['application/json']
export type UpdateStaffInput = NonNullable<
  paths['/api/v1/clinics/{id}/staff/{userId}']['patch']['requestBody']
>['content']['application/json']
export type StaffDetail = Json<paths['/api/v1/clinics/{id}/staff']['post']['responses']['201']>

export type KnowledgeArticle = Json<paths['/api/v1/admin/knowledge']['get']['responses']['200']>[number]
export type CreateArticleInput = NonNullable<
  paths['/api/v1/admin/knowledge']['post']['requestBody']
>['content']['application/json']

export type AssistantReply = Json<paths['/api/v1/pets/{id}/assistant']['post']['responses']['200']>
export type Citation = AssistantReply['citations'][number]

export type VisitDraft = Json<paths['/api/v1/pets/{id}/visit-notes/structure']['post']['responses']['200']>

export type Brief = Json<paths['/api/v1/appointments/{id}/brief']['get']['responses']['200']>

export type AdminAnswer = Json<paths['/api/v1/admin/ask']['post']['responses']['200']>
