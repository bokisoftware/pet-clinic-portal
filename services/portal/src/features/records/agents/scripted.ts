import { isRecord } from '../../../common/ai/json.js';
import { jsonReply, lastUserMessage, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

function labExplanation(data: Record<string, unknown>): string {
  const unit = data['unit'] ? ` ${textOf(data['unit'])}` : '';
  const range = data['referenceRange'] ? ` of ${textOf(data['referenceRange'])}` : '';
  const flagged =
    data['flag'] === 'high' || data['flag'] === 'low'
      ? `, and this one is marked ${textOf(data['flag'])}, which means it sits outside that range`
      : '';
  return `${textOf(data['test'], 'This test')} is a laboratory test. The result ${textOf(data['result'])}${unit} is compared with the usual range${range}${flagged}.`;
}

function explanationOf(kind: string, data: Record<string, unknown>, petName: string): string {
  switch (kind) {
    case 'lab':
      return labExplanation(data);
    case 'imaging':
      return `This is a ${textOf(data['modality'], 'scan')} image of the ${textOf(data['region'], 'body')}.${data['findings'] ? ` The vet noted: ${textOf(data['findings'])}.` : ''}`;
    case 'visit':
      return `${textOf(data['diagnosis'], 'The finding')} is what the vet found at this visit for ${petName}. The medicines on this record are the ones the vet prescribed, with the dose and how long to give them.`;
    default:
      return 'There is nothing more to explain for this record.';
  }
}

export const RECORD_SCRIPTS: ScriptBook = {
  'records-structure': (input, request) => {
    const notes = textOf(input['rawNotes'], lastUserMessage(request));
    const firstLine =
      notes
        .split('\n')
        .map((line) => line.trim())
        .find(Boolean) ?? 'General check-up';
    return jsonReply({
      diagnosis: firstLine.slice(0, 200),
      medications: [{ name: 'As discussed', dosage: 'Per the visit notes', durationDays: 7 }],
      followUpAt: undefined,
    });
  },
  'records-summarize': (input) => {
    const pet = textOf(input['petName'], 'your pet');
    const diagnosis = textOf(input['diagnosis'], 'the findings');
    return {
      text: `${pet} was seen today. The vet found ${diagnosis.toLowerCase()}. Call us if ${pet} gets worse.`,
    };
  },
  'notes-refine': (_input, request) => {
    const notes = lastUserMessage(request).replace(/\s+/g, ' ').trim();
    const sentence = notes.charAt(0).toUpperCase() + notes.slice(1);
    return {
      text: /S:/.test(request.system)
        ? `S: ${sentence}\nO: Not recorded.\nA: Not recorded.\nP: Not recorded.`
        : `${sentence}${/[.!?]$/.test(sentence) ? '' : '.'}`,
    };
  },
  'record-explain': (input) => {
    const pet = isRecord(input['pet']) ? input['pet'] : {};
    const record = isRecord(input['record']) ? input['record'] : {};
    const data = isRecord(record['data']) ? record['data'] : {};
    return jsonReply({ text: explanationOf(textOf(record['kind']), data, textOf(pet['name'], 'your pet')) });
  },
};
