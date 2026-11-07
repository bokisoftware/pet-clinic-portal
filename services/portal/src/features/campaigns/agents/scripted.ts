import { isRecord } from '../../../common/ai/json.js';
import { jsonReply, listOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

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
            body: 'Our records show that a vaccination for your pet is due or overdue. Keeping vaccinations up to date protects your pet and the animals around it.\n\nBook a visit in the portal and we will check what is needed.',
            ctaLabel: 'Book a visit',
            ctaPath: pathOf(0),
            audience: { vaccinationDue: true },
          }
        : {
            name: 'Clinic news',
            subject: 'News from your clinic',
            body: 'We have a few updates for you and your pet this month.\n\nOpen the portal to see your pets and their records.',
            ctaLabel: 'See your pets',
            ctaPath: pathOf(1),
            audience: {},
          },
    );
  },
};
