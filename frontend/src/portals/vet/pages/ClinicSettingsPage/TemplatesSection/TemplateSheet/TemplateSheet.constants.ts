import type { TemplateKind } from '../../../../../../api/generated';
import type { SectionOption } from './TemplateSheet.types';

export const FIELDS = [
  { label: 'Pet name', code: '{{ pet.name }}' },
  { label: 'Owner name', code: '{{ owner.name }}' },
  { label: 'Vet name', code: '{{ vet.name }}' },
  { label: 'Clinic name', code: '{{ clinic.name }}' },
  { label: 'Date', code: '{{ date }}' },
] as const;

export const SECTIONS: Record<TemplateKind, SectionOption[]> = {
  visit_report: [
    { value: 'reason', label: 'Reason for the visit' },
    { value: 'visit', label: 'Findings and diagnosis' },
    { value: 'medications', label: 'Medications' },
    { value: 'vaccinations', label: 'Vaccinations' },
    { value: 'labs', label: 'Lab results' },
    { value: 'imaging', label: 'Imaging' },
    { value: 'procedures', label: 'Procedures' },
    { value: 'weights', label: 'Weight' },
    { value: 'notes', label: 'Notes' },
    { value: 'summary', label: 'Summary for the owner' },
  ],
  invoice: [
    { value: 'lines', label: 'Invoice lines' },
    { value: 'payment', label: 'Payment details' },
  ],
};
