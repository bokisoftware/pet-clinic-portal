import { jsonReply, recordsOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

function citationOf(input: Record<string, unknown>): { articleId: string } | { recordId: string } | null {
  const [chunk] = recordsOf(input['chunks']);
  if (chunk && typeof chunk['articleId'] === 'string') return { articleId: chunk['articleId'] };
  const [record] = recordsOf(input['records']);
  if (record && typeof record['id'] === 'string') return { recordId: record['id'] };
  return null;
}

export const ASSISTANT_SCRIPTS: ScriptBook = {
  assistant: (input) => {
    const question = textOf(input['question']);
    const citation = citationOf(input);
    const booking = /\bbook/i.test(question);
    return jsonReply({
      answer: `Scripted answer for: ${question}`,
      citations: citation ? [citation] : [],
      suggestBooking: booking,
      urgency: booking ? 'routine' : undefined,
    });
  },
};
