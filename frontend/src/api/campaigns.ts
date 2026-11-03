import createClient from 'openapi-fetch';
import type { components, paths } from './campaigns.generated';
import { ApiError, authMiddleware, unwrap } from './client';

type Schemas = components['schemas'];

export type Campaign = Schemas['CampaignResponse'];
export type CampaignStatus = Schemas['CampaignStatus'];
export type AudienceFilter = Schemas['AudienceFilter'];
export type AudiencePreview = Schemas['AudiencePreview'];
export type CampaignStats = Schemas['CampaignStats'];
export type CreateCampaignInput = Schemas['CreateCampaignRequest'];
export type UpdateCampaignInput = Schemas['UpdateCampaignRequest'];
export type TestSendResult = Schemas['TestSendResult'];
export type MailboxItem = Schemas['MailboxItemResponse'];
export type MailboxMessage = Schemas['MailboxMessageResponse'];

export const campaignsApi = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
});
campaignsApi.use(authMiddleware);

type ValidationProblem = { title?: string; errors: Record<string, string[]> };

function isValidationProblem(value: unknown): value is ValidationProblem {
  return (
    typeof value === 'object' &&
    value !== null &&
    'errors' in value &&
    typeof value.errors === 'object' &&
    value.errors !== null
  );
}

export function unwrapCampaigns<T>(result: { data?: T; error?: unknown; response: Response }): T {
  const body = result.error;
  if (!result.response.ok && isValidationProblem(body)) {
    const details = Object.entries(body.errors).flatMap(([path, messages]) =>
      (Array.isArray(messages) ? messages : []).map((message) => ({ path, message: String(message) })),
    );
    throw new ApiError(
      result.response.status,
      'VALIDATION',
      details[0]?.message ?? body.title ?? 'The request is not valid.',
      details,
    );
  }
  return unwrap(result);
}

export function ensureOk(result: { error?: unknown; response: Response }): void {
  if (!result.response.ok) unwrapCampaigns({ ...result, data: undefined });
}
