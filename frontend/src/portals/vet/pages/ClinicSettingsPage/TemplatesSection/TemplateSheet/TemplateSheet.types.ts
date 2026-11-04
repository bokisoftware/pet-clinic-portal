import type { TemplateKind, TemplateResponse } from '../../../../../../api/generated/documents';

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
