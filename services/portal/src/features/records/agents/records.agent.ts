import { Type, type Static } from '@sinclair/typebox';
import { UpstreamError } from '../../../common/http/errors.js';
import { completeJson, completeText } from '../../../common/ai/agent-call.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import type { NoteFormat } from '../../../common/vocabulary.js';
import type { RecordDataByKind } from '../../../common/record-data.js';

export type PetContext = { name: string; species: string };
export type { NoteFormat };
export type RefineContext = PetContext & { ageYears: number | null };

export type VisitDraft = RecordDataByKind['visit'];
export type VisitMedicationDraft = VisitDraft['medications'][number];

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
  if (!diagnosis) throw new UpstreamError('No diagnosis found in the notes. Add it and try again.');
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
    const raw = await completeJson(
      this.provider,
      {
        prompt: new URL('./records-structure.md', import.meta.url),
        vars: { petName: pet.name, species: pet.species, today },
        message: rawNotes,
      },
      { schema: ModelVisitDraft, what: 'a visit draft' },
    );
    return toDraft(raw, today);
  }

  summarize(visit: VisitDraft, pet: PetContext): Promise<string> {
    return completeText(
      this.provider,
      {
        prompt: new URL('./records-summarize.md', import.meta.url),
        vars: { petName: pet.name, species: pet.species },
        message: JSON.stringify({ petName: pet.name, ...visit }),
        maxTokens: SUMMARY_MAX_TOKENS,
        timeoutMs: SUMMARY_TIMEOUT_MS,
      },
      'summary',
    );
  }

  refine(notes: string, pet: RefineContext, format: NoteFormat): Promise<string> {
    return completeText(
      this.provider,
      {
        prompt: new URL('./notes-refine.md', import.meta.url),
        vars: {
          petName: pet.name,
          species: pet.species,
          age: pet.ageYears === null ? '' : `, ${pet.ageYears} years old`,
          format: FORMATS[format].name,
          shape: FORMATS[format].shape,
        },
        message: notes,
        maxTokens: REFINE_MAX_TOKENS,
        timeoutMs: REFINE_TIMEOUT_MS,
      },
      'note',
    );
  }
}
