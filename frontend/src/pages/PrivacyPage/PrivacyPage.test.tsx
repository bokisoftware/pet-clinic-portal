import { cleanup, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { demoOff, server } from '../../test-utils/msw';
import { renderWithProviders } from '../../test-utils/render';
import { PrivacyPage } from './PrivacyPage';

describe('PrivacyPage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    cleanup();
    server.resetHandlers();
  });
  afterAll(() => server.close());

  it('names what is processed, the processors and how long data is kept', async () => {
    let asked = 0;
    server.use(
      http.get('*/api/v1/demo/config', () => {
        asked++;
        return HttpResponse.json(demoOff);
      }),
    );
    renderWithProviders(<PrivacyPage />);
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
    for (const heading of ['What is processed', 'Processors', 'How long', 'Your data'])
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    const page = screen.getByTestId('privacy-page');
    expect(page).toHaveTextContent('no tracking cookies');
    expect(page).toHaveTextContent('OpenRouter (AI requests).');
    await waitFor(() => expect(asked).toBe(1));
    expect(page).not.toHaveTextContent('Cloudflare');
  });

  it('names the human check only when one is configured', async () => {
    server.use(
      http.get('*/api/v1/demo/config', () => HttpResponse.json({ ...demoOff, turnstileSiteKey: 'site' })),
    );
    renderWithProviders(<PrivacyPage />);
    expect(
      await screen.findByText('Cloudflare Turnstile (human check) and OpenRouter (AI requests).'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('privacy-page')).toHaveTextContent(
      'Starting the demo runs Cloudflare Turnstile',
    );
  });
});
