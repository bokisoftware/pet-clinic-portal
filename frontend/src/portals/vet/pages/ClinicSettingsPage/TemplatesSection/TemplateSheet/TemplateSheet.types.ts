import type { TemplateKind, TemplateResponse, TemplateSection } from '../../../../../../api/generated';

export type Props = {
  open: boolean;
  clinicId: string;
  template: TemplateResponse | null;
  onClose: () => void;
};

export type Values = {
  kind: TemplateKind;
  name: string;
  isDefault: boolean;
  intro: string;
  closing: string;
  sections: string[];
};

export type SectionOption = { value: TemplateSection; label: string };
