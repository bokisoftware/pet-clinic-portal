import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../../errors.js'
import { FakeProvider } from '../providers/fake.provider.js'
import { AssistantAgent } from './assistant.agent.js'

const base = { petName: 'Max', species: 'dog', clinicName: 'North Paws', chunks: [], records: [] }

describe('AssistantAgent', () => {
  it('sends the agent header, the interpolated clinic and pet, and the JSON context', async () => {
    const provider = new FakeProvider()
    const agent = new AssistantAgent(provider)
    const result = await agent.run({
      ...base,
      question: 'Can I book a check?',
      chunks: [{ articleId: 'a1', chunkIndex: 0, title: 'Ears', content: 'c', distance: 0.1 }],
    })
    const req = provider.requests[0]!
    expect(req.system).toMatch(/^# agent: assistant/)
    expect(req.system).toContain('North Paws')
    expect(req.system).toContain('Max, a dog')
    expect(JSON.parse(req.messages[0]!.content)).toMatchObject({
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

  it('rejects an answer that does not match the schema', async () => {
    const provider = new FakeProvider()
    provider.complete = async () => ({ text: '{"nope":true}', usage: { inputTokens: 1, outputTokens: 1 } })
    await expect(new AssistantAgent(provider).run({ ...base, question: 'q' })).rejects.toBeInstanceOf(
      UpstreamError,
    )
  })
})
