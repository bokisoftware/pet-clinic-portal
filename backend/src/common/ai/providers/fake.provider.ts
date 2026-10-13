import type { CompleteRequest, Completion, ModelProvider, ToolCall } from '../provider.js'

// Deterministic, offline (section 11). Used in all tests and in dev when no key is configured.
//
// embed: hashed bag-of-words into 1536 dimensions, L2-normalised. Stable across runs, and texts that share
// words land closer together, so vector search returns stable and plausible neighbours.
//
// complete: scripted by agent. Prompts start with `# agent: <name>`; the last user message carries a JSON
// context object when the agent has one (see agents/*.agent.ts), which the script reads.

const DIMENSIONS = 1536

function hash32(text: string): number {
  // FNV-1a
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

// Function words carry no topic; dropping them lets content words ("ears", "hay") decide the neighbours.
const STOPWORDS = new Set(
  'a an and are as at be by can do for from has have he her his how i if in into is it its me my no not of on or our out she should so than that the their them then they this to up us was we what when which who will with you your'.split(
    ' ',
  ),
)

export function fakeEmbedding(text: string): number[] {
  const v = new Array<number>(DIMENSIONS).fill(0)
  const counts = new Map<string, number>()
  for (const w of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (w.length < 3 || STOPWORDS.has(w)) continue
    const stem = w.replace(/(ies|es|s)$/u, '')
    counts.set(stem, (counts.get(stem) ?? 0) + 1)
  }
  for (const [stem, n] of counts) {
    const weight = 1 + Math.log(n) // sublinear term frequency
    const h = hash32(stem)
    v[h % DIMENSIONS] = (v[h % DIMENSIONS] ?? 0) + weight
    // a second, sign-carrying hash spreads the mass so unrelated texts do not collide on one dimension
    const h2 = hash32(`${stem}#`)
    v[h2 % DIMENSIONS] = (v[h2 % DIMENSIONS] ?? 0) + (h2 & 1 ? 0.5 : -0.5) * weight
  }
  const norm = Math.sqrt(v.reduce((acc, x) => acc + x * x, 0)) || 1
  return v.map((x) => x / norm)
}

function agentOf(system: string): string {
  const m = /^#\s*agent:\s*([a-z-]+)/im.exec(system)
  return m?.[1] ?? 'unknown'
}

function lastUser(req: CompleteRequest): string {
  for (let i = req.messages.length - 1; i >= 0; i--) {
    const m = req.messages[i]
    if (m && m.role === 'user') return m.content
  }
  return ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseJson(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text)
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export class FakeProvider implements ModelProvider {
  readonly name = 'fake' as const
  /** Every complete() request, for tests that assert what an agent sent. */
  readonly requests: CompleteRequest[] = []

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map(fakeEmbedding)
  }

  async complete(req: CompleteRequest): Promise<Completion> {
    this.requests.push(req)
    const agent = agentOf(req.system)
    const context = parseJson(lastUser(req)) ?? {}
    const usage = { inputTokens: 100, outputTokens: 50 }

    if (agent === 'assistant') {
      const question = str(context['question'])
      const chunks: unknown[] = Array.isArray(context['chunks']) ? context['chunks'] : []
      const records: unknown[] = Array.isArray(context['records']) ? context['records'] : []
      const first = chunks[0]
      const firstRecord = records[0]
      const citations: { articleId?: string; recordId?: string }[] = []
      if (
        typeof first === 'object' &&
        first !== null &&
        'articleId' in first &&
        typeof first.articleId === 'string'
      ) {
        citations.push({ articleId: first.articleId })
      } else if (
        typeof firstRecord === 'object' &&
        firstRecord !== null &&
        'id' in firstRecord &&
        typeof firstRecord.id === 'string'
      ) {
        citations.push({ recordId: firstRecord.id })
      }
      const json = {
        answer: `Scripted answer for: ${question}`,
        citations,
        suggestBooking: /\bbook/i.test(question),
        urgency: /\bbook/i.test(question) ? 'routine' : undefined,
      }
      return { text: JSON.stringify(json), json, usage }
    }

    if (agent === 'triage') {
      const reason = str(context['reason'])
      const urgent = /blood|breath/i.test(reason)
      const json = {
        urgency: urgent ? 'urgent' : 'routine',
        note: urgent
          ? 'Mentions bleeding or breathing trouble: see as soon as possible.'
          : 'No red flags in the description.',
        durationMinutes: 30,
      }
      return { text: JSON.stringify(json), json, usage }
    }

    if (agent === 'records-structure') {
      const notes = str(context['rawNotes'])
      const firstLine =
        notes
          .split('\n')
          .map((l) => l.trim())
          .find(Boolean) ?? 'General check-up'
      const json = {
        diagnosis: firstLine.slice(0, 200),
        medications: [{ name: 'As discussed', dosage: 'Per the visit notes', durationDays: 7 }],
        followUpAt: undefined,
      }
      return { text: JSON.stringify(json), json, usage }
    }

    if (agent === 'records-summarize') {
      const pet = str(context['petName'], 'your pet')
      const diagnosis = str(context['diagnosis'], 'the findings')
      const text = `${pet} was seen today. The vet found ${diagnosis.toLowerCase()}. Follow the care plan from the visit and get in touch if anything changes.`
      return { text, usage }
    }

    if (agent === 'analytics') {
      const hasToolResult = req.messages.some((m) => m.role === 'tool')
      const tool = req.tools?.[0]
      if (!hasToolResult && tool) {
        const clinicId = str(context['clinicId'])
        const toolCalls: ToolCall[] = [
          { id: 'call-1', name: tool.name, arguments: clinicId ? { clinicId } : {} },
        ]
        return { text: '', toolCalls, usage }
      }
      const toolMessage = [...req.messages].reverse().find((m) => m.role === 'tool')
      const result = toolMessage && toolMessage.role === 'tool' ? toolMessage.content : 'no data'
      return { text: `Based on the data: ${result}`, usage }
    }

    return { text: `Scripted response (${agent})`, usage }
  }
}
