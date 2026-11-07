import type { ToolCall } from '../../../common/ai/provider.js';
import { lastUserMessage, type ScriptBook } from '../../../common/ai/scripted.js';

export const ADMIN_SCRIPTS: ScriptBook = {
  analytics: (_input, request) => {
    const tool = request.tools?.[0];
    if (tool && !request.messages.some((message) => message.role === 'tool')) {
      const toolCalls: ToolCall[] = [{ id: 'call-1', name: tool.name, arguments: {} }];
      return { text: '', toolCalls };
    }
    const toolMessage = [...request.messages].reverse().find((message) => message.role === 'tool');
    const result = toolMessage && toolMessage.role === 'tool' ? toolMessage.content : 'no data';
    return { text: `Based on the data: ${result}` };
  },
  'article-draft': (_input, request) => {
    const title = lastUserMessage(request);
    return { text: `What ${title.toLowerCase()} means for your pet.\n\nWhen to call the clinic.` };
  },
};
