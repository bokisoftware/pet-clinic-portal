import { isRecord, parseJson } from '../../../common/ai/json.js';
import { jsonReply, lastUserMessage, listOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

function topFact(fact: unknown): string {
  return isRecord(fact) ? `${textOf(fact['label'])} is ${textOf(fact['value'])}.` : 'No figures this week.';
}

export const BRIEFING_SCRIPTS: ScriptBook = {
  'admin-briefing': (_input, request) => {
    const facts = listOf(parseJson(lastUserMessage(request))).filter(isRecord);
    return jsonReply({
      headline: topFact(facts[0]),
      items: facts.slice(0, 3).map((fact) => ({
        text: `${textOf(fact['label'])} is ${textOf(fact['value'])}.`,
        facts: [textOf(fact['id'])],
        tone: 'watch',
      })),
    });
  },
};
