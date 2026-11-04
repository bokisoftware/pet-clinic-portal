export type VaccinationState = 'overdue' | 'due' | 'current';

export type VaccinationDue = {
  petId: string;
  vaccine: string;
  givenAt: string;
  nextDueAt: string;
  state: VaccinationState;
};
