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
      return `This is a ${textOf(data['modality'], 'scan')} image of the ${textOf(data['region'], 'body')}. The findings describe what the vet saw on the image: ${textOf(data['findings'], 'see the record')}.`;
    case 'visit':
      return `${textOf(data['diagnosis'], 'The finding')} is what the vet found at this visit for ${petName}. Any medicines listed are the ones usually given for it, at the dose and for the time the vet set.`;
    default:
      return 'This record is part of the medical file.';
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
      text: `${pet} was seen today. The vet found ${diagnosis.toLowerCase()}. Follow the care plan from the visit and get in touch if anything changes.`,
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
