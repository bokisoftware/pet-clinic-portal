import type { TemplateResponse, TemplateBody, TemplatePatch } from '../../../../../../api/generated';
import { SECTIONS } from './TemplateSheet.constants';
import type { Values } from './TemplateSheet.types';

export function toValues(template: TemplateResponse | null): Values {
  return template
    ? {
        kind: template.kind,
        name: template.name,
        isDefault: template.isDefault,
        intro: template.intro,
        closing: template.closing,
        sections: template.sections,
      }
    : {
        kind: 'visit_report',
        name: '',
        isDefault: false,
        intro: "Dear {{ owner.name }}, here is the report of {{ pet.name }}'s visit on {{ date }}.",
        closing: 'Kind regards,\n{{ vet.name }}',
        sections: SECTIONS.visit_report.map((section) => section.value),
      };
}

export function toBody(values: Values): TemplateBody {
  return {
    kind: values.kind,
    name: values.name.trim(),
    isDefault: values.isDefault,
    intro: values.intro,
    closing: values.closing,
    sections: SECTIONS[values.kind]
      .map((section) => section.value)
      .filter((section) => values.sections.includes(section)),
  };
}

export function toPatch(values: Values): TemplatePatch {
  const { kind: _kind, ...patch } = toBody(values);
  return patch;
}

export function withField(text: string, code: string): string {
  return `${text} ${code}`.trim();
}
