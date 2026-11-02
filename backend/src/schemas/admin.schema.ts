import { Type } from '@sinclair/typebox';
import { ClinicResponse } from './clinics.schema.js';
import { AdminArticleClinicId, AdminClinicId, DateTimeOut, Id, Nullable } from './common.schema.js';

export const AdminClinicListResponse = Type.Array(
  Type.Composite([ClinicResponse, Type.Object({ demoSandbox: Type.Boolean() })]),
);

export const ArticleResponse = Type.Object(
  {
    id: Id,
    clinicId: Nullable(Id),
    title: Type.String(),
    body: Type.String(),
    species: Nullable(Type.Array(Type.String())),
    published: Type.Boolean(),
    createdAt: DateTimeOut,
    updatedAt: DateTimeOut,
    chunkCount: Type.Integer({ minimum: 0 }),
  },
  { $id: 'KnowledgeArticle' },
);

export const ArticleListResponse = Type.Array(ArticleResponse);

export const CreateArticleBody = Type.Object({
  clinicId: AdminArticleClinicId,
  title: Type.String({ minLength: 1, maxLength: 200 }),
  body: Type.String({ minLength: 1, maxLength: 50_000 }),
  species: Type.Optional(
    Nullable(Type.Array(Type.String({ minLength: 1, maxLength: 40 }), { maxItems: 10 })),
  ),
  published: Type.Optional(Type.Boolean()),
});

export const UpdateArticleBody = Type.Partial(CreateArticleBody);

export const AskAdminBody = Type.Object({
  question: Type.String({ minLength: 1, maxLength: 1000 }),
  clinicId: AdminClinicId,
});

export const ToolResult = Type.Union([
  Type.Object({ count: Type.Integer() }),
  Type.Object({ completed: Type.Integer(), noShow: Type.Integer(), rate: Type.Number() }),
  Type.Object({
    byVet: Type.Array(Type.Object({ vetUserId: Id, vetDisplayName: Type.String(), count: Type.Integer() })),
  }),
  Type.Object({
    byClinic: Type.Array(Type.Object({ clinicId: Id, clinicName: Type.String(), count: Type.Integer() })),
  }),
  Type.Object({ completedAppointments: Type.Integer(), totalMinutes: Type.Integer() }),
  Type.Object({ error: Type.String(), expected: Type.Optional(Type.String()) }),
]);

export const AskAdminResponse = Type.Object({
  answer: Type.String(),
  toolCalls: Type.Array(
    Type.Object({
      name: Type.String(),
      arguments: Type.Object({}, { additionalProperties: Type.String() }),
      result: ToolResult,
    }),
  ),
});

export const DraftArticleBody = Type.Object({
  title: Type.String({ minLength: 1, maxLength: 200 }),
  species: Type.Optional(Type.Array(Type.String({ minLength: 1, maxLength: 40 }), { maxItems: 10 })),
});

export const DraftArticleResponse = Type.Object({ body: Type.String() });
