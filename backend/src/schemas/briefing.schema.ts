import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id } from './common.schema.js';

const Tone = Type.Union([Type.Literal('good'), Type.Literal('watch'), Type.Literal('bad')]);

export const BriefingResponse = Type.Object(
  {
    clinicId: Id,
    clinicName: Type.String(),
    generatedAt: DateTimeOut,
    headline: Type.String(),
    writtenBy: Type.Union([Type.Literal('model'), Type.Literal('rules')]),
    items: Type.Array(Type.Object({ text: Type.String(), facts: Type.Array(Type.String()), tone: Tone })),
    facts: Type.Array(
      Type.Object({ id: Type.String(), label: Type.String(), value: Type.String(), tone: Tone }),
    ),
  },
  { $id: 'Briefing' },
);

export const BriefingQuery = Type.Object({ refresh: Type.Optional(Type.Boolean()) });
