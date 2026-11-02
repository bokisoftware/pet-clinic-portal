import type { paths } from './client.generated';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type Me = Json<paths['/api/v1/me']['get']['responses']['200']>;
export type Clinic = Json<paths['/api/v1/clinics/{slug}']['get']['responses']['200']>;
export type AdminClinic = Json<paths['/api/v1/admin/clinics']['get']['responses']['200']>[number];
export type OpeningHours = Clinic['openingHours'];
export type StaffMember = Json<paths['/api/v1/clinics/{slug}/staff']['get']['responses']['200']>[number];
export type Role = Me['role'];

export type Pet = Json<paths['/api/v1/pets/{id}']['get']['responses']['200']>;
export type PetSpecies = Pet['species'];
export type PetSex = Pet['sex'];
export type CreatePetInput = NonNullable<
  paths['/api/v1/pets']['post']['requestBody']
>['content']['application/json'];
export type UpdatePetInput = NonNullable<
  paths['/api/v1/pets/{id}']['patch']['requestBody']
>['content']['application/json'];

export type Notification = Json<paths['/api/v1/notifications']['get']['responses']['200']>['items'][number];
export type NotificationKind = Notification['kind'];
export type Appointment = Json<paths['/api/v1/appointments/{id}']['get']['responses']['200']>;
export type AppointmentStatus = Appointment['status'];

export type RecordItem = Json<paths['/api/v1/records/{id}']['get']['responses']['200']>;
export type RecordKind = RecordItem['kind'];
export type CreateRecordInput = NonNullable<
  paths['/api/v1/pets/{id}/records']['post']['requestBody']
>['content']['application/json'];
export type Availability = Json<paths['/api/v1/clinics/{slug}/availability']['get']['responses']['200']>;
export type Slot = Availability['slots'][number];
export type CreateAppointmentInput = NonNullable<
  paths['/api/v1/appointments']['post']['requestBody']
>['content']['application/json'];

export type Patient = Json<paths['/api/v1/patients/{id}']['get']['responses']['200']>;
export type CreatePatientInput = NonNullable<
  paths['/api/v1/patients']['post']['requestBody']
>['content']['application/json'];
export type Client = Json<paths['/api/v1/clients']['get']['responses']['200']>[number];
export type CreateClientInput = NonNullable<
  paths['/api/v1/clients']['post']['requestBody']
>['content']['application/json'];

export type CreateClinicInput = NonNullable<
  paths['/api/v1/clinics']['post']['requestBody']
>['content']['application/json'];
export type UpdateClinicInput = NonNullable<
  paths['/api/v1/clinics/{id}']['patch']['requestBody']
>['content']['application/json'];
export type CreateStaffInput = NonNullable<
  paths['/api/v1/clinics/{id}/staff']['post']['requestBody']
>['content']['application/json'];
export type UpdateStaffInput = NonNullable<
  paths['/api/v1/clinics/{id}/staff/{userId}']['patch']['requestBody']
>['content']['application/json'];
export type StaffDetail = Json<paths['/api/v1/clinics/{id}/staff']['post']['responses']['201']>;

export type KnowledgeArticle = Json<paths['/api/v1/admin/knowledge']['get']['responses']['200']>[number];
export type CreateArticleInput = NonNullable<
  paths['/api/v1/admin/knowledge']['post']['requestBody']
>['content']['application/json'];

export type AssistantReply = Json<paths['/api/v1/pets/{id}/assistant']['post']['responses']['200']>;
export type Citation = AssistantReply['citations'][number];
export type AssistantAnswer = Pick<AssistantReply, 'answer' | 'citations' | 'suggestedAppointment'>;
export type AssistantConversation = Json<
  paths['/api/v1/assistant/conversations']['get']['responses']['200']
>[number];
export type AssistantThread = Json<paths['/api/v1/assistant/conversations/{id}']['get']['responses']['200']>;
export type AssistantStoredMessage = AssistantThread['messages'][number];

export type VisitDraft = Json<paths['/api/v1/pets/{id}/visit-notes/structure']['post']['responses']['200']>;

export type Brief = Json<paths['/api/v1/appointments/{id}/brief']['get']['responses']['200']>;

export type AdminAnswer = Json<paths['/api/v1/admin/ask']['post']['responses']['200']>;
export type AnalyticsDashboard = Json<paths['/api/v1/admin/analytics/dashboard']['get']['responses']['200']>;
export type AnalyticsKpi = AnalyticsDashboard['kpis'][number];
export type AnalyticsPeriod = AnalyticsDashboard['period'];
export type AnalyticsInsights = Json<paths['/api/v1/admin/analytics/insights']['get']['responses']['200']>;
export type AnalyticsFinding = AnalyticsInsights['findings'][number];
export type Administrator = Json<paths['/api/v1/admin/administrators']['get']['responses']['200']>[number];
export type Conversation = Json<paths['/api/v1/conversations']['get']['responses']['200']>[number];
export type ConversationDetail = Json<paths['/api/v1/conversations/{id}']['get']['responses']['200']>;
export type ChatMessage = ConversationDetail['messages'][number];
export type ConversationTriage = NonNullable<Conversation['triage']>;
export type StartConversationInput = NonNullable<
  paths['/api/v1/conversations']['post']['requestBody']
>['content']['application/json'];
export type Briefing = Json<paths['/api/v1/admin/clinics/{id}/briefing']['get']['responses']['200']>;
export type MedicationProduct = Json<paths['/api/v1/medications']['get']['responses']['200']>[number];
