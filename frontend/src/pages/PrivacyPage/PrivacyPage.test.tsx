import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { handleGetDemoConfig } from '../../api/generated/msw.gen';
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

  it('names who runs it, what is processed and how long data is kept', async () => {
    let asked = 0;
    server.use(
      handleGetDemoConfig(() => {
        asked++;
        return Response.json(demoOff);
      }),
    );
    renderWithProviders(<PrivacyPage />);
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
    for (const heading of ['Who runs this', 'What is processed', 'How long', 'Your data'])
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    const page = screen.getByTestId('privacy-page');
    expect(page).toHaveTextContent('no tracking cookies');
    expect(page).toHaveTextContent('It is not used to train models');
    expect(page).toHaveTextContent('wiped about ten minutes after you stop using it');
    await waitFor(() => expect(asked).toBe(1));
    expect(page).not.toHaveTextContent('Cloudflare');
  });

  it('names the human check only when one is configured', async () => {
    server.use(handleGetDemoConfig({ body: { ...demoOff, turnstileSiteKey: 'site' } }));
    renderWithProviders(<PrivacyPage />);
    expect(
      await screen.findByText(
        'Starting the demo runs Cloudflare Turnstile, a human check that sees your IP address and browser.',
      ),
    ).toBeInTheDocument();
  });
});
