import { describe, expect, it } from 'vitest'
import { FakeProvider } from '../providers/fake.provider.js'
import { TriageAgent } from './triage.agent.js'

describe('TriageAgent', () => {
  it('classifies urgent for bleeding or breathing trouble and routine otherwise, 30 minutes', async () => {
    const agent = new TriageAgent(new FakeProvider())
    expect(
      await agent.run({ reason: 'Coughing and short of breath', species: 'dog', ageYears: 7 }),
    ).toMatchObject({ urgency: 'urgent', durationMinutes: 30 })
    expect(await agent.run({ reason: 'Annual check-up', species: 'cat', ageYears: null })).toMatchObject({
      urgency: 'routine',
    })
  })

  it('returns null on a timeout, a provider error, or an unexpected shape', async () => {
    const slow = new FakeProvider()
    slow.complete = () => new Promise(() => undefined)
    expect(await new TriageAgent(slow, 20).run({ reason: 'x', species: 'dog', ageYears: 1 })).toBeNull()
    const failing = new FakeProvider()
    failing.complete = async () => {
      throw new Error('boom')
    }
    expect(await new TriageAgent(failing).run({ reason: 'x', species: 'dog', ageYears: 1 })).toBeNull()
    const odd = new FakeProvider()
    odd.complete = async () => ({ text: '{"urgency":"maybe"}', usage: { inputTokens: 1, outputTokens: 1 } })
    expect(await new TriageAgent(odd).run({ reason: 'x', species: 'dog', ageYears: 1 })).toBeNull()
  })

  it('tells the model the species and age', async () => {
    const provider = new FakeProvider()
    await new TriageAgent(provider).run({ reason: 'Limping', species: 'rabbit', ageYears: 3 })
    expect(provider.requests[0]?.system).toContain('Species: rabbit. Age: 3 years.')
  })
})
