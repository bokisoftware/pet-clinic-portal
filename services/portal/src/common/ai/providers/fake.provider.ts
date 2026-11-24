import {
  EMBEDDING_DIMENSIONS,
  type CompleteRequest,
  type Completion,
  type ModelProvider,
} from '../provider.js';
import { agentOf, inputOf, type ScriptBook } from '../scripted.js';

const DIMENSIONS = EMBEDDING_DIMENSIONS;

function hash32(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

const STOPWORDS = new Set(
  'a an and are as at be by can do for from has have he her his how i if in into is it its me my no not of on or our out she should so than that the their them then they this to up us was we what when which who will with you your'.split(
    ' ',
  ),
);

export function fakeEmbedding(text: string): number[] {
  const vector = new Array<number>(DIMENSIONS).fill(0);
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (word.length < 3 || STOPWORDS.has(word)) continue;
    const stem = word.replace(/(ies|es|s)$/u, '');
    counts.set(stem, (counts.get(stem) ?? 0) + 1);
  }
  for (const [stem, occurrences] of counts) {
    const weight = 1 + Math.log(occurrences);
    const slot = hash32(stem) % DIMENSIONS;
    vector[slot] = (vector[slot] ?? 0) + weight;
    const signedHash = hash32(`${stem}#`);
    const signedSlot = signedHash % DIMENSIONS;
    vector[signedSlot] = (vector[signedSlot] ?? 0) + (signedHash & 1 ? 0.5 : -0.5) * weight;
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => value / norm);
}

const OUT_OF_REQUESTS = 'This demo has used all its AI requests.';
const SCRIPTED_USAGE = { inputTokens: 100, outputTokens: 50 };

export class FakeProvider implements ModelProvider {
  readonly name = 'fake' as const;
  readonly retrievalMaxDistance = 2;

  constructor(private readonly scripts: ScriptBook = {}) {}

  async embed(texts: string[], _purpose?: unknown): Promise<number[][]> {
    return texts.map(fakeEmbedding);
  }

  async complete(request: CompleteRequest): Promise<Completion> {
    const agent = agentOf(request.system);
    const script = this.scripts[agent];
    const reply = script ? script(inputOf(request), request) : { text: OUT_OF_REQUESTS };
    return { ...reply, usage: SCRIPTED_USAGE };
  }
}
