import { isRecord, parseJson } from '../../../common/ai/json.js';
import type { ToolCall } from '../../../common/ai/provider.js';
import type { ScriptBook } from '../../../common/ai/scripted.js';

function plainFigures(result: string): string {
  const data = parseJson(result);
  const count = isRecord(data) ? data['count'] : undefined;
  if (typeof count === 'number') return `${count} ${count === 1 ? 'appointment' : 'appointments'}.`;
  return 'The figures are in the lookup below.';
}

export const ADMIN_SCRIPTS: ScriptBook = {
  analytics: (_input, request) => {
    const tool = request.tools?.[0];
    if (tool && !request.messages.some((message) => message.role === 'tool')) {
      const toolCalls: ToolCall[] = [{ id: 'call-1', name: tool.name, arguments: {} }];
      return { text: '', toolCalls };
    }
    const toolMessage = [...request.messages].reverse().find((message) => message.role === 'tool');
    const result = toolMessage && toolMessage.role === 'tool' ? toolMessage.content : 'no data';
    return { text: plainFigures(result) };
  },
  'article-draft': () => ({ text: '' }),
};
