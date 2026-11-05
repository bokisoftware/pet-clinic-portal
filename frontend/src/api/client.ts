import { client as billing } from './generated/billing/client.gen';
import * as billingSchemas from './generated/billing/zod.gen';
import { client as campaigns } from './generated/campaigns/client.gen';
import * as campaignsSchemas from './generated/campaigns/zod.gen';
import { client as documents } from './generated/documents/client.gen';
import { zErrorBody as zDocumentsError } from './generated/documents/zod.gen';
import { client as insights } from './generated/insights/client.gen';
import { zErrorBody as zInsightsError } from './generated/insights/zod.gen';
import { client as portal } from './generated/portal/client.gen';
import { readPortalError, readProblem, readServiceError } from './errorBodies';
import { readErrorsWith, retryAfterRefresh, sendToken } from './interceptors';

const SERVICES = [
  { client: portal, readError: readPortalError },
  {
    client: billing,
    readError: readProblem({
      problem: billingSchemas.zProblemDetails,
      validationProblem: billingSchemas.zHttpValidationProblemDetails,
    }),
  },
  {
    client: campaigns,
    readError: readProblem({
      problem: campaignsSchemas.zProblemDetails,
      validationProblem: campaignsSchemas.zHttpValidationProblemDetails,
    }),
  },
  { client: insights, readError: readServiceError(zInsightsError) },
  { client: documents, readError: readServiceError(zDocumentsError) },
] as const;

for (const { client, readError } of SERVICES) {
  client.setConfig({
    baseUrl: window.location.origin,
    credentials: 'same-origin',
    fetch: (request) => globalThis.fetch(request),
  });
  client.interceptors.request.use(sendToken);
  client.interceptors.response.use(retryAfterRefresh);
  client.interceptors.error.use(readErrorsWith(readError));
}
