import { Type } from '@sinclair/typebox';
import { Id } from './common.schema.js';

export const AskBody = Type.Object({
  question: Type.String({ minLength: 1, maxLength: 1000 }),
  history: Type.Optional(
    Type.Array(
      Type.Object({
        question: Type.String({ minLength: 1, maxLength: 1000 }),
        answer: Type.String({ minLength: 1, maxLength: 4000 }),
      }),
      { maxItems: 8 },
    ),
  ),
});

export const CitationSchema = Type.Object(
  { recordId: Type.Optional(Id), articleId: Type.Optional(Id), label: Type.String() },
  { $id: 'Citation' },
);

export const AskResponse = Type.Object({
  answer: Type.String(),
  citations: Type.Array(CitationSchema),
  suggestedAppointment: Type.Optional(
    Type.Object({
      urgency: Type.Union([Type.Literal('routine'), Type.Literal('soon'), Type.Literal('urgent')]),
      durationMinutes: Type.Integer(),
    }),
  ),
});
