import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id } from '../../common/schema.js';

export const CareArticleSummary = Type.Object(
  {
    id: Id,
    title: Type.String(),
    species: Type.Array(Type.String()),
    excerpt: Type.String(),
    updatedAt: DateTimeOut,
  },
  { title: 'CareArticleSummary' },
);

export const CareArticleList = Type.Array(CareArticleSummary);

export const CareArticle = Type.Object(
  { ...CareArticleSummary.properties, body: Type.String() },
  { title: 'CareArticle' },
);
