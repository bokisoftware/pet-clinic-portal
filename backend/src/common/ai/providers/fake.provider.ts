import {
  EMBEDDING_DIMENSIONS,
  type CompleteRequest,
  type Completion,
  type ModelProvider,
  type ToolCall,
} from '../provider.js'

const DIMENSIONS = EMBEDDING_DIMENSIONS

function hash32(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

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
    const weight = 1 + Math.log(n)
    const h = hash32(stem)
    v[h % DIMENSIONS] = (v[h % DIMENSIONS] ?? 0) + weight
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

function parseJsonArray(text: string): unknown[] {
  try {
    const value: unknown = JSON.parse(text)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export class FakeProvider implements ModelProvider {
  readonly name = 'fake' as const
  readonly retrievalMaxDistance = 2
  readonly requests: CompleteRequest[] = []

  async embed(texts: string[], _purpose?: unknown): Promise<number[][]> {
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
      }
      return { text: JSON.stringify(json), json, usage }
    }

    if (agent === 'records-structure') {
      const notes = str(context['rawNotes'], lastUser(req))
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

    if (agent === 'notes-refine') {
      const notes = lastUser(req).replace(/\s+/g, ' ').trim()
      const sentence = notes.charAt(0).toUpperCase() + notes.slice(1)
      const text = /S:/.test(req.system)
        ? `S: ${sentence}\nO: Not recorded.\nA: Not recorded.\nP: Not recorded.`
        : `${sentence}${/[.!?]$/.test(sentence) ? '' : '.'}`
      return { text, usage }
    }

    if (agent === 'admin-briefing') {
      const facts = parseJsonArray(lastUser(req)).filter(isRecord)
      const json = {
        headline: `${facts.length} numbers this week.`,
        items: facts.slice(0, 3).map((fact) => ({
          text: `${str(fact['label'])} is ${str(fact['value'])}.`,
          facts: [str(fact['id'])],
          tone: 'watch',
        })),
      }
      return { text: JSON.stringify(json), json, usage }
    }

    if (agent === 'analytics') {
      const hasToolResult = req.messages.some((m) => m.role === 'tool')
      const tool = req.tools?.[0]
      if (!hasToolResult && tool) {
        const toolCalls: ToolCall[] = [{ id: 'call-1', name: tool.name, arguments: {} }]
        return { text: '', toolCalls, usage }
      }
      const toolMessage = [...req.messages].reverse().find((m) => m.role === 'tool')
      const result = toolMessage && toolMessage.role === 'tool' ? toolMessage.content : 'no data'
      return { text: `Based on the data: ${result}`, usage }
    }

    if (agent === 'patient-synopsis') {
      const records: unknown[] = parseJsonArray(lastUser(req))
      return { text: `${records.length} records on file.\nNo red flags in the scripted history.`, usage }
    }

    if (agent === 'article-draft') {
      const title = lastUser(req)
      return { text: `What ${title.toLowerCase()} means for your pet.\n\nWhen to call the clinic.`, usage }
    }

    return { text: `Scripted response (${agent})`, usage }
  }
}
