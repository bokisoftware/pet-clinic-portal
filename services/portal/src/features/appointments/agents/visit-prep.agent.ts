import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { UpstreamError } from '../../../common/http/errors.js';
import { toPlainText } from '../../../common/ai/plain-text.js';
import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { ModelProvider } from '../../../common/ai/provider.js';
import { withDateFacts } from '../../../common/ai/record-facts.js';
import { parseJson } from '../../../common/ai/json.js';
import { readable } from './synopsis.agent.js';

export type VisitPrepRecord = { kind: string; occurredAt: string; data: unknown };
export type VisitPrepInput = {
  petName: string;
  species: string;
  ageYears: number | null;
  reason: string;
  today: string;
  firstVisit: boolean;
  records: VisitPrepRecord[];
};

const ModelVisitPrep = Type.Object({ lines: Type.Array(Type.String()) });
type ModelVisitPrep = Static<typeof ModelVisitPrep>;

export const VISIT_PREP_MAX_TOKENS = 400;
export const VISIT_PREP_TIMEOUT_MS = 20_000;
export const MAX_PREP_LINES = 5;
const MAX_LINE_CHARS = 200;

function describePet(input: VisitPrepInput): string {
  const age = input.ageYears === null ? '' : `${input.ageYears}-year-old `;
  return `a ${age}${input.species}`;
}

export function prepLines(raw: ModelVisitPrep): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const line of raw.lines) {
    const text = toPlainText(line).replace(/\s+/g, ' ').trim().slice(0, MAX_LINE_CHARS);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    lines.push(text.charAt(0).toUpperCase() + text.slice(1));
    if (lines.length === MAX_PREP_LINES) break;
  }
  return lines;
}

export class VisitPrepAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: VisitPrepInput): Promise<string[]> {
    const system = interpolate(loadPrompt(new URL('./visit-prep.md', import.meta.url)), {
      petName: input.petName,
      description: describePet(input),
      today: input.today,
      reason: input.reason,
    });
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            reason: input.reason,
            species: input.species,
            firstVisit: input.firstVisit,
            records: input.records.map((record) => {
              const facts = withDateFacts(record, input.today);
              return { ...facts, data: readable(facts.data) };
            }),
          }),
        },
      ],
      json: ModelVisitPrep,
      maxTokens: VISIT_PREP_MAX_TOKENS,
      timeoutMs: VISIT_PREP_TIMEOUT_MS,
    });
    const raw: unknown = completion.json ?? parseJson(completion.text);
    if (!Value.Check(ModelVisitPrep, raw))
      throw new UpstreamError('The model returned preparation notes in an unexpected shape');
    const lines = prepLines(raw);
    if (lines.length === 0) throw new UpstreamError('The model returned no preparation notes');
    return lines;
  }
}
