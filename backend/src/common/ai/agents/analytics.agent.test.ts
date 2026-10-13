import { describe, expect, it } from 'vitest'
import { FakeProvider } from '../providers/fake.provider.js'
import { AnalyticsAgent, MAX_TOOL_CALLS } from './analytics.agent.js'
import type { AnalyticsSource } from './tools/analytics.tools.js'

const source: AnalyticsSource = {
  countAppointments: async () => 8,
  noShowRate: async () => ({ completed: 3, noShow: 1, rate: 0.25 }),
  appointmentsByVet: async () => [],
  patientsByClinic: async () => [],
  revenueProxy: async () => ({ completedAppointments: 3, totalMinutes: 90, proxy: 90 }),
}

describe('AnalyticsAgent', () => {
  it('runs one tool call then answers quoting the result (fake script), with the trace', async () => {
    const agent = new AnalyticsAgent(new FakeProvider(), source)
    const result = await agent.run({ question: 'How many appointments?', clinicId: 'c1' })
    expect(result.toolCalls).toEqual([
      { name: 'countAppointments', arguments: { clinicId: 'c1' }, result: { count: 8 } },
    ])
    expect(result.answer).toBe('Based on the data: {"count":8}')
  })

  it('stops at the tool budget when the model keeps calling tools', async () => {
    const greedy = new FakeProvider()
    greedy.complete = async () => ({
      text: '',
      toolCalls: [{ id: 'x', name: 'noShowRate', arguments: {} }],
      usage: { inputTokens: 1, outputTokens: 1 },
    })
    const result = await new AnalyticsAgent(greedy, source).run({ question: 'loop' })
    expect(result.toolCalls).toHaveLength(MAX_TOOL_CALLS)
    expect(result.answer).toContain('tool budget')
  })
})
