import { describe, expect, it } from 'vitest';
import type { Message } from '../../../common/ai/provider.js';
import { RecordingProvider } from '../../../../test/fakes/recording-provider.js';
import { AnalyticsAgent, MAX_TOOL_CALLS } from './analytics.agent.js';
import type { AnalyticsSource } from './tools/analytics.tools.js';

const source: AnalyticsSource = {
  countAppointments: async (filter) => (filter.clinicId === 'c1' ? 8 : 20),
  noShowRate: async () => ({ completed: 3, noShow: 1, rate: 0.25 }),
  appointmentsByVet: async () => [],
  patientsByClinic: async () => [],
  revenueProxy: async () => ({ completedAppointments: 3, totalMinutes: 90 }),
};

describe('AnalyticsAgent', () => {
  it('forces the chosen clinic onto every tool call and answers from the result', async () => {
    const agent = new AnalyticsAgent(new RecordingProvider(), source);
    const result = await agent.run({
      question: 'How many appointments?',
      today: '2026-10-30',
      clinic: { id: 'c1', name: 'North Paws' },
    });
    expect(result.toolCalls).toEqual([
      { name: 'countAppointments', arguments: { clinicId: 'c1' }, result: { count: 8 } },
    ]);
    expect(result.answer).toBe('Based on the data: {"count":8}');
  });

  it('sends the assistant tool call back before its result', async () => {
    const provider = new RecordingProvider();
    await new AnalyticsAgent(provider, source).run({ question: 'How many?', today: '2026-10-30' });
    const second: Message[] = provider.requests[1]?.messages ?? [];
    expect(second.map((message) => message.role)).toEqual(['user', 'assistant', 'tool']);
    const assistant = second[1];
    expect(assistant?.role === 'assistant' && assistant.toolCalls?.[0]?.id).toBe('call-1');
  });

  it('stops at the tool budget and asks for a final answer without tools', async () => {
    const greedy = new RecordingProvider();
    const requests: { tools: boolean }[] = [];
    greedy.complete = async (request) => {
      requests.push({ tools: (request.tools ?? []).length > 0 });
      if (request.tools)
        return {
          text: '',
          toolCalls: [{ id: 'x', name: 'noShowRate', arguments: {} }],
          usage: { inputTokens: 1, outputTokens: 1 },
        };
      return { text: 'No-show rate is 25%.', usage: { inputTokens: 1, outputTokens: 1 } };
    };
    const result = await new AnalyticsAgent(greedy, source).run({ question: 'loop', today: '2026-10-30' });
    expect(result.toolCalls).toHaveLength(MAX_TOOL_CALLS);
    expect(result.answer).toBe('No-show rate is 25%.');
    expect(requests.at(-1)).toEqual({ tools: false });
  });
});
