import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../../errors.js'
import { FakeProvider } from '../providers/fake.provider.js'
import { AssistantAgent } from './assistant.agent.js'

const base = {
  petName: 'Max',
  species: 'dog',
  clinicName: 'North Paws',
  today: '2026-10-30',
  history: [],
  chunks: [],
  records: [],
}

describe('AssistantAgent', () => {
  it('sends the clinic, pet, date and JSON context, and keeps citations it was given', async () => {
    const provider = new FakeProvider()
    const result = await new AssistantAgent(provider).run({
      ...base,
      question: 'Can I book a check?',
      chunks: [{ articleId: 'a1', chunkIndex: 0, title: 'Ears', content: 'c', distance: 0.1 }],
    })
    const request = provider.requests[0]!
    expect(request.system).toMatch(/^# agent: assistant/)
    expect(request.system).toContain('North Paws')
    expect(request.system).toContain('Max, a dog')
    expect(request.system).toContain('2026-10-30')
    expect(JSON.parse(request.messages[0]!.content)).toMatchObject({
      question: 'Can I book a check?',
      chunks: [{ articleId: 'a1' }],
    })
    expect(result).toEqual({
      answer: 'Scripted answer for: Can I book a check?',
      citations: [{ articleId: 'a1' }],
      suggestBooking: true,
      urgency: 'routine',
    })
  })

  it('replays the last turns as a conversation before the new question', async () => {
    const provider = new FakeProvider()
    const history = Array.from({ length: 6 }, (_, turn) => ({ question: `q${turn}`, answer: `a${turn}` }))
    await new AssistantAgent(provider).run({ ...base, question: 'and the dose?', history })
    const roles = provider.requests[0]!.messages.map((message) => message.role)
    expect(roles).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
      'assistant',
      'user',
    ])
    expect(provider.requests[0]!.messages[0]!.content).toBe('q2')
  })

  it('drops citations to sources it was not given', async () => {
    const provider = new FakeProvider()
    provider.complete = async () => ({
      text: JSON.stringify({ answer: 'Yes.', citations: [{ articleId: 'made-up' }], suggestBooking: false }),
      usage: { inputTokens: 1, outputTokens: 1 },
    })
    const result = await new AssistantAgent(provider).run({ ...base, question: 'q' })
    expect(result.citations).toEqual([])
  })

  it('rejects an answer that does not match the schema', async () => {
    const provider = new FakeProvider()
    provider.complete = async () => ({ text: '{"nope":true}', usage: { inputTokens: 1, outputTokens: 1 } })
    await expect(new AssistantAgent(provider).run({ ...base, question: 'q' })).rejects.toBeInstanceOf(
      UpstreamError,
    )
  })
})
