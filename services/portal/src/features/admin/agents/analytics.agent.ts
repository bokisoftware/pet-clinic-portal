import { interpolate, loadPrompt } from '../../../common/ai/prompt.js';
import type { Message, ModelProvider } from '../../../common/ai/provider.js';
import {
  ANALYTICS_TOOL_SPECS,
  runAnalyticsTool,
  type AnalyticsSource,
  scopedArguments,
} from './tools/analytics.tools.js';

export const MAX_TOOL_CALLS = 5;

export type ToolTrace = { name: string; arguments: Record<string, unknown>; result: unknown };
export type AnalyticsAnswer = { answer: string; toolCalls: ToolTrace[] };
export type AnalyticsQuestion = { question: string; today: string; clinic?: { id: string; name: string } };

export class AnalyticsAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly source: AnalyticsSource,
  ) {}

  async run(input: AnalyticsQuestion): Promise<AnalyticsAnswer> {
    const system = interpolate(loadPrompt(new URL('./analytics.md', import.meta.url)), {
      today: input.today,
      scope: input.clinic
        ? `Every question is about ${input.clinic.name} (clinic id ${input.clinic.id}).`
        : 'Questions cover all clinics unless the administrator names one.',
    });
    const messages: Message[] = [{ role: 'user', content: input.question }];
    const trace: ToolTrace[] = [];

    while (trace.length < MAX_TOOL_CALLS) {
      const completion = await this.provider.complete({ system, messages, tools: ANALYTICS_TOOL_SPECS });
      const calls = completion.toolCalls ?? [];
      if (calls.length === 0) return { answer: completion.text, toolCalls: trace };
      messages.push({ role: 'assistant', content: completion.text, toolCalls: calls });
      for (const call of calls) {
        const args = scopedArguments(call.name, call.arguments, input.clinic?.id);
        const result =
          trace.length < MAX_TOOL_CALLS
            ? await runAnalyticsTool(this.source, call.name, args, input.clinic?.id)
            : { error: 'tool budget used up; answer with what you have' };
        trace.push({ name: call.name, arguments: args, result });
        messages.push({
          role: 'tool',
          toolCallId: call.id,
          name: call.name,
          content: JSON.stringify(result),
        });
      }
    }
    const final = await this.provider.complete({
      system,
      messages: [...messages, { role: 'user', content: 'Answer now from the tool results above.' }],
    });
    return { answer: final.text, toolCalls: trace };
  }
}
