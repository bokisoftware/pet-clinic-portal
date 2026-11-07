import { jsonReply, recordsOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

export const ANALYTICS_SCRIPTS: ScriptBook = {
  'dashboard-insights': (input) =>
    jsonReply({
      findings: recordsOf(input['figures'])
        .slice(0, 3)
        .map((figure) => ({
          headline: textOf(figure['label']),
          text: `${textOf(figure['label'])}: ${textOf(figure['facts'])}`,
          figure: textOf(figure['id']),
          tone: 'watch',
        })),
      followUps: [`Which vet saw the most appointments in the last ${textOf(input['period'], '30 days')}?`],
    }),
};
