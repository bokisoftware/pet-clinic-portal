import { jsonReply, recordsOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

function citationOf(input: Record<string, unknown>): { articleId: string } | { recordId: string } | null {
  const [chunk] = recordsOf(input['chunks']);
  if (chunk && typeof chunk['articleId'] === 'string') return { articleId: chunk['articleId'] };
  const [record] = recordsOf(input['records']);
  if (record && typeof record['id'] === 'string') return { recordId: record['id'] };
  return null;
}

const OUT_OF_REQUESTS_ANSWER =
  "This demo has used all its AI requests, so the assistant can't answer. Message the clinic instead.";

export const ASSISTANT_SCRIPTS: ScriptBook = {
  assistant: (input) => {
    const question = textOf(input['question']);
    const citation = citationOf(input);
    const booking = /\bbook/i.test(question);
    return jsonReply({
      answer: OUT_OF_REQUESTS_ANSWER,
      citations: citation ? [citation] : [],
      suggestBooking: booking,
      urgency: booking ? 'routine' : undefined,
    });
  },
};
