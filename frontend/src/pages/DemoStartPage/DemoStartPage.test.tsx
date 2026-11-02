import { cleanup, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearSession } from '../../auth/store';
import { vetUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { renderRoute } from '../../test-utils/router';
import { DemoStartPage } from '.';

const config = { enabled: true, turnstileSiteKey: null, resetHourUtc: 3, leaseMinutes: 120 };

describe('DemoStartPage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });
  afterAll(() => server.close());

  it('starts a sandbox and lands on the vet home', async () => {
    let started = 0;
    server.use(
      http.get('/api/v1/demo/config', () => HttpResponse.json(config)),
      http.post('/api/v1/demo/start', () => {
        started++;
        return HttpResponse.json({ accessToken: 'tok', user: { ...vetUser, demo: true } });
      }),
    );
    const { user } = renderRoute(<DemoStartPage />, { path: '/demo' });
    await user.click(screen.getByTestId('start-demo-button'));
    expect(await screen.findByTestId('location')).toHaveTextContent('/clinic/today');
    expect(started).toBe(1);
  });

  it('waits for the human check when a site key is configured', async () => {
    server.use(
      http.get('/api/v1/demo/config', () => HttpResponse.json({ ...config, turnstileSiteKey: 'site' })),
    );
    renderRoute(<DemoStartPage />, { path: '/demo' });
    expect(await screen.findByTestId('turnstile-widget')).toBeInTheDocument();
    expect(screen.getByTestId('start-demo-button')).toBeDisabled();
  });
});
