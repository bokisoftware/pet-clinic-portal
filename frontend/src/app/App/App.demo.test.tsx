import { render, screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../../testing/msw';
import { App } from './App';
import { handleGetDemoConfig, handleRefreshSession, handleStartDemo } from '../../api/generated/msw.gen';
import { problem } from '../../testing/problems';

describe('App in demo mode', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());

  it('offers the demo from the landing page and reports a busy demo', async () => {
    server.use(
      handleRefreshSession(() => new HttpResponse(null, { status: 204 })),
      handleGetDemoConfig(() =>
        HttpResponse.json({
          enabled: true,
          turnstileSiteKey: null,
          resetHourUtc: 3,
          inbox: true,
          leaseMinutes: 120,
        }),
      ),
      handleStartDemo(() => problem(503, 'The demo is busy: every sandbox clinic is in use.')),
    );
    render(<App />);
    (await screen.findByTestId('landing-demo')).click();
    expect(await screen.findByTestId('demo-start-page')).toBeInTheDocument();
    expect(screen.getByTestId('how-demo-works-link')).toHaveAttribute('href', '/demo/how-it-works');
    screen.getByTestId('start-demo-button').click();
    expect(await screen.findByTestId('demo-start-error')).toHaveTextContent('The demo is busy');
  });
});
