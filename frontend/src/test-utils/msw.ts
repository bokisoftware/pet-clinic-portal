import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const demoOff = { enabled: false, turnstileSiteKey: null, resetHourUtc: 3, leaseMinutes: 120 };

export const server = setupServer(http.get('*/api/v1/demo/config', () => HttpResponse.json(demoOff)));
