import type { UseQueryResult } from '@tanstack/react-query';
import type { Appointment, PetRecord, ProblemDetails } from '../../../../api/generated';
import type { usePatientSheets } from './PatientDetailPage.hooks';

export type PatientTab = 'overview' | 'records' | 'appointments' | 'invoices' | 'files' | 'about';

export type PatientQueries = {
  records: UseQueryResult<PetRecord[], ProblemDetails>;
  appointments: UseQueryResult<Appointment[], ProblemDetails>;
};

export type PatientSheets = ReturnType<typeof usePatientSheets>;
