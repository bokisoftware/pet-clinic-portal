import { describe, expect, it } from 'vitest'
import { approxTokens, chunkText, embedArticle } from './embeddings.js'
import { FakeProvider } from './providers/fake.provider.js'

const paragraph = (n: number, words = 120) => Array.from({ length: words }, (_, i) => `p${n}w${i}`).join(' ')

describe('chunkText', () => {
  it('keeps a short article as one chunk', () => {
    const chunks = chunkText(`${paragraph(1, 50)}\n\n${paragraph(2, 50)}`)
    expect(chunks).toHaveLength(1)
    expect(chunks[0]?.index).toBe(0)
  })

  it('splits on paragraph boundaries near the target size and overlaps the tail paragraph', () => {
    const body = [1, 2, 3, 4, 5, 6].map((n) => paragraph(n, 120)).join('\n\n') // ~156 tokens each
    const chunks = chunkText(body, 500, 160)
    expect(chunks.length).toBeGreaterThanOrEqual(2)
    for (const c of chunks) expect(approxTokens(c.content)).toBeLessThanOrEqual(500 + 160)
    // each chunk starts at a paragraph boundary
    for (const c of chunks) expect(c.content.startsWith('p')).toBe(true)
    // the paragraph that closes chunk 0 opens chunk 1 (overlap)
    const lastOfFirst = chunks[0]!.content.split('\n\n').at(-1)
    expect(chunks[1]!.content.split('\n\n')[0]).toBe(lastOfFirst)
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i))
  })

  it('embedArticle returns one vector per chunk', async () => {
    const result = await embedArticle(
      new FakeProvider(),
      `${paragraph(1, 300)}\n\n${paragraph(2, 300)}\n\n${paragraph(3, 300)}`,
    )
    expect(result.length).toBeGreaterThanOrEqual(2)
    for (const c of result) expect(c.embedding).toHaveLength(1536)
  })
})
