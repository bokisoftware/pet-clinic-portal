import { isRecord } from '../../../common/ai/json.js';
import { jsonReply, listOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

function goalTitle(goal: string): string {
  const title = goal.trim().replace(/\s+/g, ' ').slice(0, 80);
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : 'Message from the clinic';
}

export const CAMPAIGN_SCRIPTS: ScriptBook = {
  'campaign-draft': (input) => {
    const paths = listOf(input['paths']);
    const pathOf = (index: number) => {
      const entry = paths[index];
      return isRecord(entry) ? textOf(entry['path']) : '';
    };
    return jsonReply(
      /vaccin|booster|check-?up|visit/i.test(textOf(input['goal']))
        ? {
            name: 'Vaccination reminder',
            subject: 'Time for a vaccination check',
            body: 'Our records show that a vaccination for your pet is due or overdue.\n\nBook an appointment in the portal and we will check what is needed.',
            ctaLabel: 'Book appointment',
            ctaPath: pathOf(0),
            audience: { vaccinationDue: true },
          }
        : {
            name: goalTitle(textOf(input['goal'])),
            subject: goalTitle(textOf(input['goal'])),
            body: 'Write your message here.',
            ctaLabel: 'See your pets',
            ctaPath: pathOf(1),
            audience: {},
          },
    );
  },
};
