import type { PatientQueries, PatientTab } from '../PatientDetailPage.types';

export type Props = { tab: PatientTab; petId: string; queries: PatientQueries; timeZone: string | undefined };
