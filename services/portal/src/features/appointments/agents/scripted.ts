import { isRecord, parseJson } from '../../../common/ai/json.js';
import {
  jsonReply,
  lastUserMessage,
  listOf,
  recordsOf,
  textOf,
  type ScriptBook,
} from '../../../common/ai/scripted.js';

const ANIMALS_IN_A_CARRIER = new Set(['cat', 'rabbit', 'other']);

function homeCareMedicine(name: string, dose: unknown): string {
  return `${name}: ${textOf(dose)}. Give it with a little food.`;
}

export const APPOINTMENT_SCRIPTS: ScriptBook = {
  triage: (input) => {
    const urgent = /blood|breath/i.test(textOf(input['reason']));
    return jsonReply({
      urgency: urgent ? 'urgent' : 'routine',
      note: urgent
        ? 'Mentions bleeding or breathing trouble: see as soon as possible.'
        : 'No red flags in the description.',
    });
  },
  'patient-synopsis': (_input, request) => {
    const records = listOf(parseJson(lastUserMessage(request)));
    return {
      text: `${records.length} ${records.length === 1 ? 'record' : 'records'} on file.\nNothing urgent in them.`,
    };
  },
  'home-care': (input) => {
    const pet = textOf(input['petName'], 'your pet');
    const medicines: string[] = [];
    let found = `${pet} was checked over during the visit.`;
    let comeBack = 'Come back if any of the signs above appear, or whenever you are worried.';
    for (const record of recordsOf(input['records'])) {
      const data = isRecord(record['data']) ? record['data'] : {};
      if (record['kind'] === 'medication' && typeof data['medicine'] === 'string')
        medicines.push(homeCareMedicine(data['medicine'], data['dose']));
      if (record['kind'] !== 'visit') continue;
      if (typeof data['diagnosis'] === 'string') found = `The vet found ${data['diagnosis'].toLowerCase()}.`;
      if (typeof data['follow-up'] === 'string')
        comeBack = `Please come back on ${data['follow-up']} for a check.`;
      for (const prescribed of recordsOf(data['medicines']))
        if (typeof prescribed['medicine'] === 'string')
          medicines.push(homeCareMedicine(prescribed['medicine'], prescribed['dose']));
    }
    return jsonReply({
      found,
      medicines,
      watchFor: ['Less appetite or no interest in food', 'Vomiting, or being much quieter than usual'],
      comeBack,
    });
  },
  'visit-prep': (input) => {
    const reason = textOf(input['reason']);
    const records = recordsOf(input['records']);
    const lines: string[] = [];
    if (/blood|surgery|dental|sedat|neuter|spay/i.test(reason))
      lines.push('No food from midnight before the appointment; water is fine.');
    if (records.some((record) => record['kind'] === 'medication' || record['kind'] === 'visit'))
      lines.push('Bring the medicines your pet is on, or a list with the doses.');
    if (/vaccin|booster/i.test(reason) || records.some((record) => record['kind'] === 'vaccination'))
      lines.push('Bring the vaccination record if you have it at home.');
    lines.push(
      ANIMALS_IN_A_CARRIER.has(textOf(input['species'], 'pet'))
        ? 'Use a carrier with a towel inside and keep it covered on the way.'
        : 'Bring your dog on a short lead and skip a long walk just before.',
    );
    if (input['firstVisit'] === true)
      lines.push('Arrive ten minutes early for the first appointment so we can set up the file.');
    lines.push('Write down anything you noticed at home so nothing is forgotten.');
    return jsonReply({ lines: lines.slice(0, 5) });
  },
};
