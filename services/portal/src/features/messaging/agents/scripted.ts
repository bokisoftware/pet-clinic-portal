import { isRecord } from '../../../common/ai/json.js';
import { jsonReply, listOf, textOf, type ScriptBook } from '../../../common/ai/scripted.js';

function triageOf(body: string) {
  if (/blood|bleed|breath|collaps|seizure|poison/i.test(body))
    return {
      urgency: 'urgent',
      reason: 'Owner reports a red-flag sign; needs to be seen today.',
      suggestedAction: 'call',
    };
  if (/vomit|diarrh|limp|lump|worse|swollen|infect/i.test(body))
    return {
      urgency: 'soon',
      reason: 'Symptoms described could worsen over days; examination advised.',
      suggestedAction: 'book',
    };
  return {
    urgency: 'routine',
    reason: 'Follow-up question with no red flags in the message.',
    suggestedAction: 'reply',
  };
}

const VET_SUGGESTIONS = [
  'Thanks for letting us know; I have added a note to the record.',
  'Could you send a photo so I can take a look?',
  'Please book a visit through the portal so we can examine this.',
];

const OWNER_SUGGESTIONS = [
  'Thank you, that helps.',
  'Should I book a visit?',
  'I can send a photo if that helps.',
];

export const MESSAGING_SCRIPTS: ScriptBook = {
  'inbox-triage': (input) => {
    const fromOwner = [...listOf(input['conversation'])]
      .reverse()
      .find((message) => isRecord(message) && message['from'] === 'owner');
    return jsonReply(triageOf(isRecord(fromOwner) ? textOf(fromOwner['body']) : ''));
  },
  'quick-replies': (input) =>
    jsonReply({ suggestions: input['replyingAs'] === 'vet' ? VET_SUGGESTIONS : OWNER_SUGGESTIONS }),
};
