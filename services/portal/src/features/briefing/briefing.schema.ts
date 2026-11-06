import { Type } from '@sinclair/typebox';
import { ToneSchema, WrittenBySchema } from '../analytics/analytics.schema.js';
import { DateTimeOut, Id } from '../../common/schema.js';

export const BriefingResponse = Type.Object(
  {
    clinicId: Id,
    clinicName: Type.String(),
    generatedAt: DateTimeOut,
    headline: Type.String(),
    writtenBy: WrittenBySchema,
    items: Type.Array(
      Type.Object(
        { text: Type.String(), facts: Type.Array(Type.String()), tone: ToneSchema },
        { title: 'BriefingItem' },
      ),
    ),
    facts: Type.Array(
      Type.Object(
        { id: Type.String(), label: Type.String(), value: Type.String(), tone: ToneSchema },
        { title: 'BriefingFact' },
      ),
    ),
  },
  { title: 'Briefing' },
);

export const BriefingQuery = Type.Object({ refresh: Type.Optional(Type.Boolean()) });
