import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { withDateFacts } from '../../../common/ai/record-facts.js';
import { parseJson } from '../../../common/ai/json.js';
import { readable } from './synopsis.agent.js';

export type HomeCareRecord = { kind: string; occurredAt: string; data: unknown; summary: string | null };
export type HomeCareInput = {
  petName: string;
  species: string;
  ageYears: number | null;
  visitDate: string;
  reason: string;
  today: string;
  records: HomeCareRecord[];
};
export type RecordedMedicine = { name: string; dosage: string; durationDays?: number };

const ModelHomeCare = Type.Object({
  found: Type.String(),
  medicines: Type.Array(Type.String()),
  watchFor: Type.Array(Type.String()),
  comeBack: Type.String(),
});
type ModelHomeCare = Static<typeof ModelHomeCare>;

export const HOME_CARE_MAX_TOKENS = 900;
export const HOME_CARE_TIMEOUT_MS = 30_000;
export const HOME_CARE_MAX_CHARS = 2000;
const MAX_LINE_CHARS = 240;
const MAX_WATCH_LINES = 6;
const MAX_MEDICINE_LINES = 10;

function isMedicine(value: unknown): value is RecordedMedicine {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'dosage' in value &&
    typeof value.dosage === 'string'
  );
}

export function recordedMedicines(records: { kind: string; data: unknown }[]): RecordedMedicine[] {
  const out: RecordedMedicine[] = [];
  for (const record of records) {
    if (record.kind === 'medication' && isMedicine(record.data)) out.push(record.data);
    if (record.kind === 'visit' && typeof record.data === 'object' && record.data !== null) {
      const medications = 'medications' in record.data ? record.data.medications : undefined;
      if (Array.isArray(medications)) for (const m of medications) if (isMedicine(m)) out.push(m);
    }
  }
  return out;
}

function describePet(input: HomeCareInput): string {
  const age = input.ageYears === null ? '' : `${input.ageYears}-year-old `;
  return `a ${age}${input.species}`;
}

function clean(line: string): string {
  return toPlainText(line).replace(/\s+/g, ' ').trim().slice(0, MAX_LINE_CHARS);
}

function recordedLine(medicine: RecordedMedicine): string {
  const days = medicine.durationDays === undefined ? '' : ` for ${medicine.durationDays} days`;
  return `${medicine.name}: ${medicine.dosage}${days}.`;
}

export function medicineLines(modelLines: string[], recorded: RecordedMedicine[]): string[] {
  if (recorded.length === 0) return [];
  const names = recorded.map((m) => m.name.trim().toLowerCase()).filter(Boolean);
  const kept = modelLines
    .map(clean)
    .filter((line) => names.some((name) => line.toLowerCase().includes(name)))
    .slice(0, MAX_MEDICINE_LINES);
  const missing = recorded.filter(
    (m) => !kept.some((line) => line.toLowerCase().includes(m.name.trim().toLowerCase())),
  );
  return [...kept, ...missing.map(recordedLine)];
}

export function homeCareText(draft: ModelHomeCare, input: HomeCareInput): string {
  const medicines = medicineLines(draft.medicines, recordedMedicines(input.records));
  const watchFor = draft.watchFor.map(clean).filter(Boolean).slice(0, MAX_WATCH_LINES);
  const sections = [
    `Home care after the visit on ${input.visitDate}:`,
    `What we found\n${clean(draft.found)}`,
    `Medicines and how to give them\n${medicines.length ? medicines.join('\n') : 'No medicines were prescribed at this visit.'}`,
    watchFor.length ? `What to watch for\n${watchFor.join('\n')}` : '',
    `When to come back\n${clean(draft.comeBack)}`,
  ].filter(Boolean);
  const text = sections.join('\n\n');
  return text.length <= HOME_CARE_MAX_CHARS ? text : text.slice(0, HOME_CARE_MAX_CHARS).trimEnd();
}

export class HomeCareAgent {
  constructor(private readonly provider: ModelProvider) {}

  async draft(input: HomeCareInput): Promise<string> {
    const system = interpolate(loadPrompt(new URL('./home-care.md', import.meta.url)), {
      petName: input.petName,
      description: describePet(input),
      visitDate: input.visitDate,
      reason: input.reason,
    });
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            petName: input.petName,
            records: input.records.map((record) => {
              const facts = withDateFacts(record, input.today);
              return { ...facts, data: readable(facts.data) };
            }),
          }),
        },
      ],
      json: ModelHomeCare,
      maxTokens: HOME_CARE_MAX_TOKENS,
      timeoutMs: HOME_CARE_TIMEOUT_MS,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelHomeCare, raw))
      throw new UpstreamError('The model returned home-care instructions in an unexpected shape');
    if (!clean(raw.found) || !clean(raw.comeBack))
      throw new UpstreamError('The model returned empty home-care instructions');
    return homeCareText(raw, input);
  }
}
