import type { ModelProvider } from './provider.js'

// Chunking (section 11): ~500 tokens per chunk with ~50 tokens of overlap, cut on paragraph boundaries.
// Tokens are approximated as words × 1.3, which is close enough for sizing.

export type Chunk = { index: number; content: string }

const TARGET_TOKENS = 500
const OVERLAP_TOKENS = 50

export function approxTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.ceil(words * 1.3)
}

export function chunkText(
  body: string,
  targetTokens = TARGET_TOKENS,
  overlapTokens = OVERLAP_TOKENS,
): Chunk[] {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const chunks: Chunk[] = []
  let current: string[] = []
  let currentTokens = 0

  const flush = () => {
    if (current.length === 0) return
    chunks.push({ index: chunks.length, content: current.join('\n\n') })
    // overlap: carry the tail paragraphs whose size stays under the overlap budget
    const carried: string[] = []
    let carriedTokens = 0
    for (let i = current.length - 1; i >= 0; i--) {
      const p = current[i]!
      const t = approxTokens(p)
      if (carriedTokens + t > overlapTokens) break
      carried.unshift(p)
      carriedTokens += t
    }
    current = carried
    currentTokens = carriedTokens
  }

  for (const paragraph of paragraphs) {
    const t = approxTokens(paragraph)
    if (currentTokens + t > targetTokens && current.length > 0) flush()
    current.push(paragraph)
    currentTokens += t
  }
  if (current.length > 0 && (chunks.length === 0 || current.join('\n\n') !== chunks.at(-1)?.content)) {
    // only emit the trailing buffer if it adds paragraphs beyond the carried overlap
    const lastChunk = chunks.at(-1)?.content ?? ''
    if (!lastChunk.endsWith(current.join('\n\n')))
      chunks.push({ index: chunks.length, content: current.join('\n\n') })
  }
  return chunks
}

export type EmbeddedChunk = Chunk & { embedding: number[] }

/** Chunks an article body and embeds every chunk with the configured provider. */
export async function embedArticle(provider: ModelProvider, body: string): Promise<EmbeddedChunk[]> {
  const chunks = chunkText(body)
  const vectors = await provider.embed(chunks.map((c) => c.content))
  return chunks.map((c, i) => ({ ...c, embedding: vectors[i] ?? [] }))
}
