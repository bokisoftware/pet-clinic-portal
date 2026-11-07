import type { ModelProvider } from './provider.js';

export type Chunk = { index: number; content: string };

const TARGET_TOKENS = 200;
const OVERLAP_TOKENS = 0;

export function approxTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil(words * 1.3);
}

export function chunkText(
  body: string,
  targetTokens = TARGET_TOKENS,
  overlapTokens = OVERLAP_TOKENS,
): Chunk[] {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const chunks: Chunk[] = [];
  let current: string[] = [];
  let currentTokens = 0;

  const flush = () => {
    if (current.length === 0) return;
    chunks.push({ index: chunks.length, content: current.join('\n\n') });
    const carried: string[] = [];
    let carriedTokens = 0;
    for (let index = current.length - 1; index >= 0; index--) {
      const paragraph = current[index]!;
      const tokens = approxTokens(paragraph);
      if (carriedTokens + tokens > overlapTokens) break;
      carried.unshift(paragraph);
      carriedTokens += tokens;
    }
    current = carried;
    currentTokens = carriedTokens;
  };

  for (const paragraph of paragraphs) {
    const tokens = approxTokens(paragraph);
    if (currentTokens + tokens > targetTokens && current.length > 0) flush();
    current.push(paragraph);
    currentTokens += tokens;
  }
  if (current.length > 0 && (chunks.length === 0 || current.join('\n\n') !== chunks.at(-1)?.content)) {
    const lastChunk = chunks.at(-1)?.content ?? '';
    if (!lastChunk.endsWith(current.join('\n\n')))
      chunks.push({ index: chunks.length, content: current.join('\n\n') });
  }
  return chunks;
}

export type EmbeddedChunk = Chunk & { embedding: number[] };

export async function embedArticle(provider: ModelProvider, body: string): Promise<EmbeddedChunk[]> {
  const chunks = chunkText(body);
  const vectors = await provider.embed(
    chunks.map((chunk) => chunk.content),
    'document',
  );
  return chunks.map((chunk, index) => ({ ...chunk, embedding: vectors[index] ?? [] }));
}
