import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { parseJson } from '../../../common/ai/json.js';
import type { NoteFormat } from '../../../common/vocabulary.js';

export type PetContext = { name: string; species: string };
export type { NoteFormat };
export type RefineContext = PetContext & { ageYears: number | null };

export type VisitMedicationDraft = { name: string; dosage: string; durationDays?: number };
export type VisitDraft = { diagnosis: string; medications: VisitMedicationDraft[]; followUpAt?: string };

const ModelVisitDraft = Type.Object({
  diagnosis: Type.String(),
  medications: Type.Array(
    Type.Object({
      name: Type.String(),
      dosage: Type.String(),
      durationDays: Type.Union([Type.Integer(), Type.Null()]),
    }),
  ),
  followUpAt: Type.Optional(Type.String()),
});
type ModelVisitDraft = Static<typeof ModelVisitDraft>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const SUMMARY_MAX_TOKENS = 500;
export const SUMMARY_TIMEOUT_MS = 15_000;
export const REFINE_MAX_TOKENS = 900;
export const REFINE_TIMEOUT_MS = 30_000;

const FORMATS: Record<NoteFormat, { name: string; shape: string }> = {
  prose: {
    name: 'short paragraphs',
    shape: 'Write one to three short paragraphs in the order the notes give.',
  },
  soap: {
    name: 'SOAP form',
    shape:
      'Use four lines starting with "S:", "O:", "A:" and "P:" (subjective, objective, assessment, plan). Write "Not recorded." after a heading the notes say nothing about.',
  },
};
const MAX_MEDICATIONS = 20;

function toDraft(raw: ModelVisitDraft, today: string): VisitDraft {
  const diagnosis = raw.diagnosis.trim().slice(0, 500);
  if (!diagnosis) throw new UpstreamError('The model did not find a diagnosis in the notes');
  const medications = raw.medications
    .map((medication) => ({
      name: medication.name.trim().slice(0, 120),
      dosage: medication.dosage.trim().slice(0, 200),
      durationDays: medication.durationDays,
    }))
    .filter((medication) => medication.name && medication.dosage)
    .slice(0, MAX_MEDICATIONS)
    .map((medication): VisitMedicationDraft => {
      const days = medication.durationDays;
      return days !== null && days >= 1 && days <= 3650
        ? { name: medication.name, dosage: medication.dosage, durationDays: days }
        : { name: medication.name, dosage: medication.dosage };
    });
  const draft: VisitDraft = { diagnosis, medications };
  const followUp = raw.followUpAt?.trim();
  if (followUp && ISO_DATE.test(followUp) && !Number.isNaN(Date.parse(followUp)) && followUp >= today)
    draft.followUpAt = followUp;
  return draft;
}

export class RecordsAgent {
  constructor(private readonly provider: ModelProvider) {}

  async structure(rawNotes: string, pet: PetContext, today: string): Promise<VisitDraft> {
    const system = interpolate(loadPrompt(new URL('./records-structure.md', import.meta.url)), {
      petName: pet.name,
      species: pet.species,
      today,
    });
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: rawNotes }],
      json: ModelVisitDraft,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelVisitDraft, raw))
      throw new UpstreamError('The model returned a visit draft in an unexpected shape');
    return toDraft(raw, today);
  }

  async summarize(visit: VisitDraft, pet: PetContext): Promise<string> {
    const system = interpolate(loadPrompt(new URL('./records-summarize.md', import.meta.url)), {
      petName: pet.name,
      species: pet.species,
    });
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: JSON.stringify({ petName: pet.name, ...visit }) }],
      maxTokens: SUMMARY_MAX_TOKENS,
      timeoutMs: SUMMARY_TIMEOUT_MS,
    });
    const text = toPlainText(completion.text);
    if (!text) throw new UpstreamError('The model returned an empty summary');
    return text;
  }

  async refine(notes: string, pet: RefineContext, format: NoteFormat): Promise<string> {
    const system = interpolate(loadPrompt(new URL('./notes-refine.md', import.meta.url)), {
      petName: pet.name,
      species: pet.species,
      age: pet.ageYears === null ? '' : `, ${pet.ageYears} years old`,
      format: FORMATS[format].name,
      shape: FORMATS[format].shape,
    });
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: notes }],
      maxTokens: REFINE_MAX_TOKENS,
      timeoutMs: REFINE_TIMEOUT_MS,
    });
    const text = toPlainText(completion.text);
    if (!text) throw new UpstreamError('The model returned an empty note');
    return text;
  }
}
