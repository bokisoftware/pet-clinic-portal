import { client as billing } from './generated/billing/client.gen';
import { client as campaigns } from './generated/campaigns/client.gen';
import { client as documents } from './generated/documents/client.gen';
import { client as insights } from './generated/insights/client.gen';
import { client as portal } from './generated/portal/client.gen';
import { readProblem } from './errorBodies';
import { readErrorsWith, retryAfterRefresh, sendToken } from './interceptors';

for (const client of [portal, billing, campaigns, insights, documents]) {
  client.setConfig({
    baseUrl: window.location.origin,
    credentials: 'same-origin',
    fetch: (request) => globalThis.fetch(request),
  });
  client.interceptors.request.use(sendToken);
  client.interceptors.response.use(retryAfterRefresh);
  client.interceptors.error.use(readErrorsWith(readProblem));
}
