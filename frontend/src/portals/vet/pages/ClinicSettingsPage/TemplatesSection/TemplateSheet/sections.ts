import type { TemplateKind } from '../../../../../../api/generated/documents';
import type { SectionOption } from './sections.types';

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
