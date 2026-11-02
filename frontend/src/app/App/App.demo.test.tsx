import { render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../../test-utils/msw';
import { App } from './App';

describe('App in demo mode', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());

  it('offers the demo next to the login and reports a busy demo', async () => {
    server.use(
      http.post('*/api/v1/auth/refresh', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/v1/demo/config', () =>
        HttpResponse.json({ enabled: true, turnstileSiteKey: null, resetHourUtc: 3, leaseMinutes: 120 }),
      ),
      http.post('*/api/v1/demo/start', () =>
        HttpResponse.json(
          { error: { code: 'BUSY', message: 'The demo is busy: every sandbox clinic is in use.' } },
          { status: 503 },
        ),
      ),
    );
    render(<App />);
    expect(await screen.findByTestId('clinic-login-page')).toBeInTheDocument();
    const callout = await screen.findByTestId('demo-callout');
    within(callout).getByTestId('try-demo-button').click();
    expect(await screen.findByTestId('demo-start-page')).toBeInTheDocument();
    expect(screen.getByTestId('how-demo-works-link')).toHaveAttribute('href', '/demo/how-it-works');
    screen.getByTestId('start-demo-button').click();
    expect(await screen.findByTestId('demo-start-error')).toHaveTextContent('The demo is busy');
  });
});
