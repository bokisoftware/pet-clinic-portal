import { Type } from '@sinclair/typebox'
import { ClinicResponse } from './clinics.schema.js'
import { DateTimeOut, Id, Nullable } from './common.schema.js'

export const AdminClinicListResponse = Type.Array(ClinicResponse)

export const ArticleResponse = Type.Object(
  {
    id: Id,
    clinicId: Nullable(Id), // response
    title: Type.String(),
    body: Type.String(),
    species: Nullable(Type.Array(Type.String())),
    published: Type.Boolean(),
    createdAt: DateTimeOut,
    updatedAt: DateTimeOut,
    chunkCount: Type.Integer({ minimum: 0 }),
  },
  { $id: 'KnowledgeArticle' },
)

export const ArticleListResponse = Type.Array(ArticleResponse)

export const CreateArticleBody = Type.Object({
  clinicId: Type.Optional(Nullable(Id)), // admin-only
  title: Type.String({ minLength: 1, maxLength: 200 }),
  body: Type.String({ minLength: 1, maxLength: 50_000 }),
  species: Type.Optional(
    Nullable(Type.Array(Type.String({ minLength: 1, maxLength: 40 }), { maxItems: 10 })),
  ),
  published: Type.Optional(Type.Boolean()),
})

export const UpdateArticleBody = Type.Partial(CreateArticleBody)

export const AskAdminBody = Type.Object({
  question: Type.String({ minLength: 1, maxLength: 1000 }),
  clinicId: Type.Optional(Id), // admin-only
})

export const AskAdminResponse = Type.Object({
  answer: Type.String(),
  toolCalls: Type.Array(
    Type.Object({ name: Type.String(), arguments: Type.Unknown(), result: Type.Unknown() }),
  ),
})
