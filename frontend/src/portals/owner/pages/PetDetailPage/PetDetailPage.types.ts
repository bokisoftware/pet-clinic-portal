import type { UseQueryResult } from '@tanstack/react-query';
import type { Appointment, PetRecord, ProblemDetails } from '../../../../api/generated';

export type PetTab = 'overview' | 'records' | 'appointments' | 'invoices' | 'files' | 'about';

export type PetQueries = {
  records: UseQueryResult<PetRecord[], ProblemDetails>;
  appointments: UseQueryResult<Appointment[], ProblemDetails>;
};
