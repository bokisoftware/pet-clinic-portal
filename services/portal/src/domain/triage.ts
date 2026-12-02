import { Type, type Static } from '@sinclair/typebox';
import { StringEnum } from '../common/schema.js';
import { TRIAGE_ACTIONS, URGENCIES } from './vocabulary.js';

export const UrgencySchema = StringEnum(URGENCIES, { title: 'Urgency' });

export const ConversationTriage = Type.Object(
  {
    urgency: UrgencySchema,
    reason: Type.String(),
    suggestedAction: StringEnum(TRIAGE_ACTIONS, { title: 'SuggestedAction' }),
  },
  {
    title: 'ConversationTriage',
    description: "Clinic staff only: the model's urgency read of the latest owner message",
  },
);

export type ConversationTriage = Static<typeof ConversationTriage>;
