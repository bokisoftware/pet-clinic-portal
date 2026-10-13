import { loadPrompt } from '../prompt.js'
import type { Message, ModelProvider } from '../provider.js'
import { ANALYTICS_TOOL_SPECS, runAnalyticsTool, type AnalyticsSource } from './tools/analytics.tools.js'

// Section 11: a visible tool loop with a hard cap of 5 tool calls. No framework.

export const MAX_TOOL_CALLS = 5

export type ToolTrace = { name: string; arguments: Record<string, unknown>; result: unknown }
export type AnalyticsAnswer = { answer: string; toolCalls: ToolTrace[] }

export class AnalyticsAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly source: AnalyticsSource,
  ) {}

  async run(input: { question: string; clinicId?: string }): Promise<AnalyticsAnswer> {
    const system = loadPrompt('analytics')
    const messages: Message[] = [
      {
        role: 'user',
        content: JSON.stringify({ question: input.question, clinicId: input.clinicId ?? null }),
      },
    ]
    const trace: ToolTrace[] = []

    for (let round = 0; round < MAX_TOOL_CALLS + 1; round++) {
      const completion = await this.provider.complete({
        system,
        messages,
        tools: ANALYTICS_TOOL_SPECS,
        maxTokens: 500,
      })
      const calls = completion.toolCalls ?? []
      if (calls.length === 0 || trace.length >= MAX_TOOL_CALLS) {
        const answer =
          completion.text.trim() || 'I could not finish within the tool budget; here is what I found so far.'
        return { answer, toolCalls: trace }
      }
      messages.push({
        role: 'assistant',
        content: completion.text || `[calling ${calls.map((c) => c.name).join(', ')}]`,
      })
      for (const call of calls) {
        if (trace.length >= MAX_TOOL_CALLS) break
        const result = await runAnalyticsTool(this.source, call.name, call.arguments)
        trace.push({ name: call.name, arguments: call.arguments, result })
        messages.push({ role: 'tool', toolCallId: call.id, name: call.name, content: JSON.stringify(result) })
      }
    }
    return {
      answer: 'I could not finish within the tool budget; here is what I found so far.',
      toolCalls: trace,
    }
  }
}
