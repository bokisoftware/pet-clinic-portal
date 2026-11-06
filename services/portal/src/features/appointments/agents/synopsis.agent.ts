import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { withDateFacts } from '../../../common/ai/record-facts.js';

export type SynopsisRecord = { kind: string; occurredAt: string; data: unknown; summary: string | null };
export type SynopsisInput = {
  petName: string;
  species: string;
  breed: string | null;
  ageYears: number | null;
  today: string;
  records: SynopsisRecord[];
};

export const MAX_SYNOPSIS_LINES = 4;

const READABLE_KEYS: Record<string, string> = {
  kg: 'weight kg',
  vaccine: 'vaccine',
  nextDueAt: 'next dose due',
  diagnosis: 'diagnosis',
  medications: 'medicines',
  followUpAt: 'follow-up',
  durationDays: 'days',
  dosage: 'dose',
  name: 'medicine',
  text: 'note',
};

const ABSENCE =
  /^(\w[\w ]{0,30}:\s*)?(none|no\b.*|nothing\b.*|not (on file|recorded|available)\b.*|n\/a)\.?$/i;

export function readable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(readable);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [READABLE_KEYS[key] ?? key, readable(inner)]),
  );
}

export function keepSynopsisLine(line: string): boolean {
  return !ABSENCE.test(line) && !/^[a-z]+[A-Z]\w*\s*:/.test(line);
}

function describePet(input: SynopsisInput): string {
  const age = input.ageYears === null ? '' : `${input.ageYears}-year-old `;
  return `a ${age}${input.breed ? `${input.breed} ` : ''}${input.species}`;
}

export class SynopsisAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: SynopsisInput): Promise<string[]> {
    const system = interpolate(loadPrompt(new URL('./patient-synopsis.md', import.meta.url)), {
      petName: input.petName,
      description: describePet(input),
      today: input.today,
    });
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify(
            input.records.map((record) => {
              const facts = withDateFacts(record, input.today);
              return { ...facts, data: readable(facts.data) };
            }),
          ),
        },
      ],
    });
    const lines = toPlainText(completion.text)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .filter(keepSynopsisLine)
      .map((line) => line.charAt(0).toUpperCase() + line.slice(1))
      .slice(0, MAX_SYNOPSIS_LINES);
    if (lines.length === 0) throw new UpstreamError('The model returned an empty synopsis');
    return lines;
  }
}
